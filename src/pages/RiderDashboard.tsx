"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, Schedule, Delivery, Notification, Establishment, RouteHistoryItem, getDeliveryOperationalDate, isSameDayString } from '../utils/db';
import { realtimeGps } from '../utils/realtimeGps';
import { screenWakeLock } from '../utils/screenWakeLock';
import { NEIGHBORHOOD_RATES } from '../utils/neighborhoods';
import { 
  DollarSign, 
  Calendar, 
  Bell, 
  LogOut, 
  TrendingUp, 
  CheckCircle, 
  MapPin, 
  Clock, 
  AlertCircle,
  History,
  X,
  Plus,
  Share2,
  MessageSquare,
  ShieldAlert,
  Check,
  Compass,
  Download,
  RotateCw,
  Sparkles,
  Filter,
  Hash,
  Link2,
  HelpCircle,
  Loader2,
  Wallet,
  Coins,
  Receipt,
  Search,
  Tag,
  CreditCard,
  Banknote,
  CheckCircle2,
  QrCode,
  Copy,
  ChevronDown
} from 'lucide-react';
import DeliveryNotesModal from '../components/DeliveryNotesModal';
import CustomerChatModal from '../components/CustomerChatModal';
import ScheduleChatModal from '../components/ScheduleChatModal';
import ChatToastBanner, { ChatToast } from '../components/ChatToastBanner';
import TermsOfServiceModal from '../components/TermsOfServiceModal';
import RiderFinancialMetricsCard from '../components/RiderFinancialMetricsCard';
import { sendDeviceNotification, playNotificationSound, requestNotificationPermission } from '../utils/notifications';
import { gpsManager, GpsState } from '../utils/gpsManager';
import GpsTracking, { GpsLocation as NativeGpsLocation } from '../plugins/gpsTracking';
import { Capacitor } from '@capacitor/core';
import BatteryOptimization from '../plugins/batteryOptimization';

import { getAdminFeeForDelivery, getRiderNetForDelivery } from '../utils/financialCalculations';

const getThisMonday = (): string => {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);

  const year = monday.getFullYear();
  const month = String(monday.getMonth() + 1).padStart(2, '0');
  const dateNum = String(monday.getDate()).padStart(2, '0');
  return `${year}-${month}-${dateNum}`;
};

const PAGE_SIZE = 30;

export default function RiderDashboard() {
  const navigate = useNavigate();
  const [user] = useState(db.getCurrentUser());
  
  // Estado do modal de termos de uso
  const [showTermsModal, setShowTermsModal] = useState(false);
  
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [establishments, setEstablishments] = useState<Establishment[]>([]);
  const [routeHistory, setRouteHistory] = useState<RouteHistoryItem[]>([]);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'confirmation' | 'schedules' | 'history' | 'earnings' | 'rates' | 'game'>('dashboard');
  
  // 🆕 Estados para a aba de Confirmação de Pedidos
  const IFOOD_CONFIRMATION_URL = 'https://confirmacao-entrega-propria.ifood.com.br/';
  const [iframeKey, setIframeKey] = useState(0);

  // 🎮 Estados para o jogo 2048
  const [gameStarted, setGameStarted] = useState(false);
  const [gameScore, setGameScore] = useState(0);
  const [gameBestScore, setGameBestScore] = useState(0);
  const [gameBoard, setGameBoard] = useState<(number | null)[][]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [highScores, setHighScores] = useState<Array<{rider_name: string, score: number, date: string}>>([]);
  const [animatingCells, setAnimatingCells] = useState<Set<string>>(new Set());
  const [mergingCells, setMergingCells] = useState<Set<string>>(new Set());
  const gameIntervalRef = useRef<number | null>(null);
  const touchStartRef = useRef<{x: number, y: number} | null>(null);

  const [historyDisplayLimit, setHistoryDisplayLimit] = useState(PAGE_SIZE);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeToast, setActiveToast] = useState<ChatToast | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const [rateSearch, setRateSearch] = useState('');
  const [ratePriceFilter, setRatePriceFilter] = useState<number | 'all'>('all');

  const [gpsState, setGpsState] = useState<GpsState>({
    currentLocation: null,
    quality: 'off',
    errorMessage: null,
    isNavigating: false
  });

  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [isSubmittingDelivery, setIsSubmittingDelivery] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState<Delivery | null>(null);
  const [launchForm, setLaunchForm] = useState({
    establishmentId: '',
    value: '8.00',
    orderNumber: '',
    notes: '',
    deliveryType: 'standard' as 'standard' | 'same_address',
    additionalValue: '',
    additionalReason: '',
    linkedOrderNumber: '',
    paymentMethod: 'already_paid' as 'already_paid' | 'money' | 'card_debit' | 'card_credit' | 'pix_delivery',
    orderCollectionAmount: '',
    changeFor: ''
  });

  const [notesDeliveryId, setNotesDeliveryId] = useState<string | null>(null);
  const [customerChatDeliveryId, setCustomerChatDeliveryId] = useState<string | null>(null);
  const [activeScheduleChatId, setActiveScheduleChatId] = useState<string | null>(null);
  
  // Sistema de mensagens não lidas
  const [unreadDeliveryChats, setUnreadDeliveryChats] = useState<Set<string>>(new Set());
  const [unreadScheduleChats, setUnreadScheduleChats] = useState<Set<string>>(new Set());

  const [scheduleEstFilter, setScheduleEstFilter] = useState('');
  const [scheduleDateFilter, setScheduleDateFilter] = useState('');

  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState<'all' | 'active' | 'pending' | 'rejected' | 'cancelled'>('all');
  const [deliveryFeatureFilter, setDeliveryFeatureFilter] = useState<'all' | 'same_order_number' | 'with_additional' | 'linked' | 'standard'>('all');

  const [filterMode, setFilterMode] = useState<'smart_shift' | 'date_range' | 'all'>('smart_shift');
  const [smartDate, setSmartDate] = useState<string>(db.getOperationalDateString());
  const [smartPeriod, setSmartPeriod] = useState<'all_shifts' | 'night_shift' | 'morning_shift' | 'afternoon_shift'>('all_shifts');
  
  const [historyEstFilter, setHistoryEstFilter] = useState('');
  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');
  const [historyOrderNumberFilter, setHistoryOrderNumberFilter] = useState('');

  const [earningsPeriodMode, setEarningsPeriodMode] = useState<'this_week' | 'last_week' | 'today' | 'this_month' | 'custom'>('this_week');
  const [earningsCustomFrom, setEarningsCustomFrom] = useState<string>('');
  const [earningsCustomTo, setEarningsCustomTo] = useState<string>('');
  const [earningsPaidFilter, setEarningsPaidFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [earningsFeatureFilter, setEarningsFeatureFilter] = useState<'all' | 'same_order_number' | 'with_additional' | 'linked' | 'standard'>('all');
  const [earningsEstFilter, setEarningsEstFilter] = useState<string>('');

  const resolveEst = (id: string): Establishment | undefined => {
    return db.resolveEstablishment(id);
  };

  useEffect(() => {
    gpsManager.startTracking();
    
    // ⚡ ATIVAR WAKE LOCK - Tela não vai descansar
    screenWakeLock.enableWakeLock();
    
    const unsubscribeGps = gpsManager.subscribe((state) => {
      setGpsState(state);
    });
    
    return () => {
      unsubscribeGps();
      // Desativar wake lock ao sair
      screenWakeLock.disableWakeLock();
    };
  }, []);

  const activePos = gpsState.currentLocation;

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallPwa = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(() => setDeferredPrompt(null));
    } else {
      alert('Para instalar o app e manter o GPS ativo em segundo plano:\n1. Toque nos 3 pontinhos do navegador\n2. Clique em "Adicionar à Tela Inicial"');
    }
  };

  const loadData = React.useCallback(() => {
    if (!user) return;
    const allUsers = db.getUsers();
    const freshUser = allUsers.find(u => db.isSameUser(u.id, user.id)) || user;
    
    const allSchedules = db.getSchedules().filter(s => 
      db.isSameUser(s.riderId, freshUser.id)
    );

    const rawDeliveries = db.getDeliveries().filter(d => 
      db.isSameUser(d.riderId, freshUser.id)
    );

    // 🔧 CORREÇÃO: Não deduplicar - todas as entregas devem aparecer mesmo com IDs duplicados
    // (O problema de IDs duplicados deve ser corrigido no banco de dados ou na geração de IDs)
    const allDeliveries = rawDeliveries;

    // 🔍 DEBUG: Log detalhado para rastrear perdas
    const today = new Date().toISOString().split('T')[0];
    const oct12Deliveries = allDeliveries.filter(d => d.date === '2026-10-12');
    if (oct12Deliveries.length > 0 && freshUser.name === 'Andrey keveny Martins Alves') {
      console.log('🔍 DEBUG: Entregas de 2026-10-12 para Andrey:', {
        total: oct12Deliveries.length,
        orderNumbers: oct12Deliveries.map(d => d.orderNumber).sort(),
        ids: oct12Deliveries.map(d => d.id),
        times: oct12Deliveries.map(d => d.time).sort()
      });
    }

    const allNotifications = db.getNotifications().filter(n => 
      db.isSameUser(n.riderId, freshUser.id)
    );

    const allEsts = db.getEstablishments().filter(e => e.active);
    const myRoutes = db.getRouteHistory().filter(r => db.isSameUser(r.riderId, freshUser.id));
    
    const sortedSchedules = [...allSchedules].sort((a, b) => a.date.localeCompare(b.date) || a.shift.localeCompare(b.shift) || a.id.localeCompare(b.id));
    const sortedDeliveries = [...allDeliveries].sort((a, b) => 
      b.date.localeCompare(a.date) || 
      b.time.localeCompare(a.time) || 
      b.id.localeCompare(a.id)
    );

    const sortedNotifications = [...allNotifications].sort((a, b) => b.date.localeCompare(a.date));

    // Otimização mobile: só atualizar state se houve mudanças reais
    setSchedules(prev => JSON.stringify(prev) !== JSON.stringify(sortedSchedules) ? sortedSchedules : prev);
    setDeliveries(prev => {
      const changed = JSON.stringify(prev) !== JSON.stringify(sortedDeliveries);
      if (changed) {
        console.log('📦 RiderDashboard: Deliveries atualizadas', {
          antes: prev.length,
          depois: sortedDeliveries.length,
          active: sortedDeliveries.filter(d => d.status === 'active').length,
          pending: sortedDeliveries.filter(d => d.status === 'pending').length,
          cancelled: sortedDeliveries.filter(d => d.status === 'cancelled').length
        });
      }
      return changed ? sortedDeliveries : prev;
    });
    setNotifications(prev => JSON.stringify(prev) !== JSON.stringify(sortedNotifications) ? sortedNotifications : prev);
    setEstablishments(prev => JSON.stringify(prev) !== JSON.stringify(allEsts) ? allEsts : prev);
    setRouteHistory(prev => JSON.stringify(prev) !== JSON.stringify(myRoutes) ? myRoutes : prev);
  }, [user]);

  // Função para aceitar os termos de uso
  const handleAcceptTerms = () => {
    if (!user) return;
    const termsKey = `terms_accepted_${user.id}`;
    const acceptanceData = {
      acceptedAt: new Date().toISOString(),
      version: '1.0',
      userId: user.id,
      userName: user.name
    };
    localStorage.setItem(termsKey, JSON.stringify(acceptanceData));
    setShowTermsModal(false);
    
    // Agora sim, iniciar o sistema
    requestNotificationPermission();
    loadData();
  };

  useEffect(() => {
    if (!user || user.role !== 'rider') {
      navigate('/login');
      return;
    }
    
    // Verificar se o usuário já aceitou os termos
    const termsKey = `terms_accepted_${user.id}`;
    const hasAcceptedTerms = localStorage.getItem(termsKey);
    
    if (!hasAcceptedTerms) {
      setShowTermsModal(true);
      return; // Não carregar dados até aceitar os termos
    }
    
    requestNotificationPermission();
    loadData();

    // Otimização mobile: polling inteligente baseado na visibilidade da página
    let interval: any;
    
    const setupPolling = () => {
      clearInterval(interval);
      // 🔥 OTIMIZADO: Polling reduzido - Realtime cobre atualizações em tempo real
      const pollInterval = 300000; // 5 minutos
      
      interval = setInterval(() => {
        // Só fazer pull se a página está visível (economia de bateria mobile)
        if (!document.hidden) {
          db.pullFromSupabase().then(() => loadData());
        }
      }, pollInterval);
    };

    // Configurar polling inicial
    setupPolling();

    // Reconfigurar quando aba muda
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        setupPolling();
        loadData(); // Refresh imediato quando volta a ficar visível
      } else {
        clearInterval(interval); // Parar polling quando não visível (economia bateria)
      }
    };

    const handleSyncComplete = () => loadData();
    const handleHistoryUpdated = () => loadData();

    // Adicionar listeners para notificações de chat e escala
    const unsubscribeChat = realtimeGps.subscribeToChatNotifications((payload) => {
      // Chat notifications são processadas automaticamente no realtimeGps
      console.log('💬 Notificação de chat recebida:', payload.fromUserName);
      
      // Refresh dados se a mensagem é para este usuário
      if (payload.toUserId === user?.id) {
        loadData();
        
        // Adicionar badge visual de mensagem não lida
        if (payload.type === 'delivery_chat') {
          setUnreadDeliveryChats(prev => new Set(prev).add(payload.entityId));
        } else if (payload.type === 'schedule_chat') {
          setUnreadScheduleChats(prev => new Set(prev).add(payload.entityId));
        }
        
        // Toast visual quando app está aberto
        setActiveToast({
          id: `chat_${Date.now()}`,
          title: `💬 ${payload.fromUserName}`,
          message: payload.message.length > 60 ? `${payload.message.substring(0, 60)}...` : payload.message,
          sender: payload.fromUserName
        });
        
        // Remove toast após 5 segundos
        setTimeout(() => setActiveToast(null), 5000);
      }
    });

    const unsubscribeSchedule = realtimeGps.subscribeToScheduleNotifications((payload) => {
      // Schedule notifications são processadas automaticamente no realtimeGps
      console.log('📅 Notificação de escala recebida:', payload.action);
      
      // Sempre refresh dados quando escalas mudam
      if (payload.riderId === user?.id) {
        loadData();
      }
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('db-sync-complete', handleSyncComplete);
    window.addEventListener('route-history-updated', handleHistoryUpdated);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('db-sync-complete', handleSyncComplete);
      window.removeEventListener('route-history-updated', handleHistoryUpdated);
      unsubscribeChat();
      unsubscribeSchedule();
    };
  }, [user, navigate, activeTab, loadData]);

  const orderNumberCountMap = useMemo(() => {
    const map = new Map<string, number>();
    deliveries.forEach(d => {
      if (d.status === 'cancelled') return;
      const num = (d.orderNumber || '').trim().replace('#', '');
      if (num) {
        const opDate = getDeliveryOperationalDate(d.date, d.time);
        const key = `${opDate}_${num}`;
        map.set(key, (map.get(key) || 0) + 1);
      }
    });
    return map;
  }, [deliveries]);

  const getOrderRepeatCount = (d: Delivery): number => {
    const num = (d.orderNumber || '').trim().replace('#', '');
    if (!num) return 0;
    const opDate = getDeliveryOperationalDate(d.date, d.time);
    return orderNumberCountMap.get(`${opDate}_${num}`) || 0;
  };

  const handleLogout = async () => {
    if (user) {
      await gpsManager.stopTracking();
      await db.clearRiderLocation(user.id);
    }
    db.setCurrentUser(null);
    navigate('/login');
  };

  const handleShareTracking = (deliveryId: string) => {
    const origin = window.location.origin || `${window.location.protocol}//${window.location.host}`;
    const link = `${origin}/#/track/${deliveryId}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(() => {
        setCopiedId(deliveryId);
        setTimeout(() => setCopiedId(null), 2500);
      }).catch(() => {
        prompt('Copie o link de rastreio para o cliente:', link);
      });
    } else {
      prompt('Copie o link de rastreio para o cliente:', link);
    }
  };

  const operationalTodayStr = db.getOperationalDateString();

  // CORRIDAS DO DIA (compara tanto pela data do turno quanto pela data gravada)
  const todayDeliveries = useMemo(() => {
    return deliveries.filter(d => {
      const opDate = getDeliveryOperationalDate(d.date, d.time);
      return isSameDayString(opDate, operationalTodayStr) || isSameDayString(d.date, operationalTodayStr);
    });
  }, [deliveries, operationalTodayStr]);

  const todayApprovedDeliveries = todayDeliveries.filter(d => d.status === 'active');
  const todayGrossEarnings = todayApprovedDeliveries.reduce((sum, d) => 
    sum + Number(d.value || 0) + Number(d.additionalValue || 0), 0); // ✅ CORRIGIDO: Inclui adicional
  const todayNetEarnings = todayApprovedDeliveries.reduce((sum, d) => sum + getRiderNetForDelivery(d), 0);

  const getFutureSchedules = () => {
    const limit = new Date();
    limit.setDate(limit.getDate() + 30);
    const limitDateStr = db.getOperationalDateString(limit);

    return schedules.filter(s => {
      return s.date >= operationalTodayStr && s.date <= limitDateStr;
    }).sort((a, b) => a.date.localeCompare(b.date) || a.shift.localeCompare(b.shift) || a.id.localeCompare(b.id));
  };

  const filteredFutureSchedules = getFutureSchedules().filter(s => {
    let matchesEst = true;
    if (scheduleEstFilter) {
      matchesEst = db.isSameEstablishment(s.establishmentId, scheduleEstFilter);
    }
    const matchesDate = scheduleDateFilter ? isSameDayString(s.date, scheduleDateFilter) : true;
    return matchesEst && matchesDate;
  });

  const handleMarkAsRead = (id: string) => {
    const updated = notifications.map(n => n.id === id ? { ...n, read: true } : n);
    setNotifications(updated);
    const allNotif = db.getNotifications();
    const updatedAll = allNotif.map(n => n.id === id ? { ...n, read: true } : n);
    db.setNotifications(updatedAll);
  };

  const getScheduledEstablishmentsToday = (): Establishment[] => {
    const todaySchedules = schedules.filter(s => isSameDayString(s.date, operationalTodayStr));
    const resolvedEsts = todaySchedules
      .map(s => db.resolveEstablishment(s.establishmentId))
      .filter((e): e is Establishment => !!e);
    
    const uniqueEsts: Establishment[] = [];
    resolvedEsts.forEach(e => {
      if (!uniqueEsts.some(x => db.isSameEstablishment(x.id, e.id))) {
        uniqueEsts.push(e);
      }
    });

    return uniqueEsts;
  };

  const getRiderHistoryEstablishments = () => {
    const scheduledEstIds = new Set(schedules.map(s => s.establishmentId));
    const deliveryEstIds = new Set(deliveries.map(d => d.establishmentId));
    const allRelatedEstIds = new Set([...scheduledEstIds, ...deliveryEstIds]);

    return establishments.filter(e => 
      allRelatedEstIds.has(e.id) || 
      Array.from(allRelatedEstIds).some(id => db.isSameEstablishment(e.id, id))
    );
  };

  const availableDeliveriesForLinking = todayDeliveries.filter(d => 
    (!editingDelivery || d.id !== editingDelivery.id) && d.orderNumber
  );

  const handleLaunchDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmittingDelivery) return;

    const scheduledEsts = getScheduledEstablishmentsToday();
    if (scheduledEsts.length === 0) {
      alert('Acesso negado: Você não está escalado em nenhum estabelecimento para o dia de hoje.');
      return;
    }

    if (!scheduledEsts.some(e => db.isSameEstablishment(e.id, launchForm.establishmentId))) {
      alert('Erro: Você só pode lançar corridas para o estabelecimento em que está escalado hoje.');
      return;
    }

    const baseVal = parseFloat(launchForm.value.replace(',', '.'));
    const addVal = parseFloat((launchForm.additionalValue || '0').replace(',', '.')) || 0;
    const finalVal = baseVal + addVal;

    if (isNaN(finalVal) || finalVal <= 0) {
      alert('Erro: O valor da肌 corrida deve ser maior que zero.');
      return;
    }

    const cleanOrderNumber = launchForm.orderNumber.trim().replace('#', '');
    if (!cleanOrderNumber) {
      alert('Erro: O número do pedido é obrigatório.');
      return;
    }

    if (!/^\d{1,4}$/.test(cleanOrderNumber)) {
      alert('Erro: O número do pedido deve conter apenas números (máximo 4 dígitos).');
      return;
    }

    const collectionAmount = launchForm.orderCollectionAmount ? parseFloat(launchForm.orderCollectionAmount.replace(',', '.')) : undefined;
    const changeForValue = launchForm.changeFor ? parseFloat(launchForm.changeFor.replace(',', '.')) : undefined;

    if (!db.lockOrder(cleanOrderNumber, operationalTodayStr, new Date().toTimeString().slice(0, 5))) {
      alert('Aviso: Este pedido já está sendo gravado no momento.');
      return;
    }

    const dupCheck = db.checkDuplicateOrderNumber(cleanOrderNumber, operationalTodayStr, new Date().toTimeString().slice(0, 5), editingDelivery?.id);
    if (dupCheck.isDuplicate) {
      db.unlockOrder(cleanOrderNumber, operationalTodayStr, new Date().toTimeString().slice(0, 5));
      const scheduledEst = getScheduledEstablishmentsToday()[0]?.name || dupCheck.establishmentName || 'seu estabelecimento';
      alert(
        `⚠️ Atenção: Não é possível lançar o pedido #${cleanOrderNumber}.\n\n` +
        `Este número de pedido já consta lançado hoje por "${dupCheck.riderName}".\n\n` +
        `Caso seja uma entrega duplicada ou dividida, por favor solicite o lançamento ao Administrador ou ao Estabelecimento (${scheduledEst}) onde você está escalado / lotado.`
      );
      return;
    }

    setIsSubmittingDelivery(true);

    try {
      const activeSchedule = schedules.find(s => db.isSameEstablishment(s.establishmentId, launchForm.establishmentId) && isSameDayString(s.date, operationalTodayStr));
      const nowStr = new Date().toISOString();

      const isSame = launchForm.deliveryType === 'same_address' || Number(baseVal) === 4 || Boolean(launchForm.linkedOrderNumber);

      if (editingDelivery) {
        // Edição: usar função otimizada para atualizar apenas 1 registro
        const updates: Partial<Delivery> = {
          establishmentId: launchForm.establishmentId,
          value: baseVal, // ✅ CORRIGIDO: apenas valor base, sem adicional
          orderNumber: cleanOrderNumber,
          notes: launchForm.notes.trim() || undefined,
          deliveryType: isSame ? ('same_address' as const) : ('standard' as const),
          additionalValue: addVal > 0 ? addVal : undefined,
          additionalReason: launchForm.additionalReason?.trim() || undefined,
          linkedOrderNumber: isSame ? (launchForm.linkedOrderNumber?.trim().replace('#', '') || undefined) : undefined,
          paymentMethod: launchForm.paymentMethod || 'already_paid',
          orderCollectionAmount: collectionAmount,
          changeFor: changeForValue,
          scheduleId: activeSchedule?.id || editingDelivery.scheduleId,
          updatedAt: nowStr
        };

        await db.updateSingleDelivery(editingDelivery.id, updates);
        alert('Corrida atualizada com sucesso!');
      } else {
        // Inserção: usar função otimizada para inserir apenas 1 registro
        const newDelivery: Delivery = {
          id: 'd_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          riderId: user.id,
          establishmentId: launchForm.establishmentId,
          date: operationalTodayStr,
          time: new Date().toTimeString().slice(0, 5),
          value: baseVal, // ✅ CORRIGIDO: apenas valor base, sem adicional
          status: 'pending',
          scheduleId: activeSchedule?.id,
          orderNumber: cleanOrderNumber,
          notes: launchForm.notes.trim() || undefined,
          deliveryType: isSame ? ('same_address' as const) : ('standard' as const),
          additionalValue: addVal > 0 ? addVal : undefined,
          additionalReason: launchForm.additionalReason?.trim() || undefined,
          linkedOrderNumber: isSame ? (launchForm.linkedOrderNumber?.trim().replace('#', '') || undefined) : undefined,
          paymentMethod: launchForm.paymentMethod || 'already_paid',
          orderCollectionAmount: collectionAmount,
          changeFor: changeForValue,
          updatedAt: nowStr
        };

        await db.addSingleDelivery(newDelivery);
        alert(`🎉 Corrida #${cleanOrderNumber} lançada com sucesso! Aguardando aprovação.`);
      }

      setShowLaunchModal(false);
      setEditingDelivery(null);
      setLaunchForm({ establishmentId: '', value: '8.00', orderNumber: '', notes: '', deliveryType: 'standard', additionalValue: '', additionalReason: '', linkedOrderNumber: '', paymentMethod: 'already_paid', orderCollectionAmount: '', changeFor: '' });
      // Não chamar loadData() - o realtime já atualiza automaticamente
    } catch (err) {
      console.error('Erro ao salvar corrida:', err);
      alert('Erro ao gravar corrida. Tente novamente.');
    } finally {
      setIsSubmittingDelivery(false);
      db.unlockOrder(cleanOrderNumber, operationalTodayStr, new Date().toTimeString().slice(0, 5));
    }
  };

  const handleSendCustomerMessage = async (text: string) => {
    if (!customerChatDeliveryId) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    
    const formattedMessage = `[${dateStr} ${timeStr} - Motoboy (${user?.name})]: ${text}`;
    const currentDelivery = deliveries.find(d => d.id === customerChatDeliveryId);
    if (!currentDelivery) return;

    const updatedChat = currentDelivery.customerChat ? `${currentDelivery.customerChat}\n${formattedMessage}` : formattedMessage;

    try {
      // Atualizar no banco
      await db.updateSingleDelivery(customerChatDeliveryId, {
        customerChat: updatedChat
      });

      // Enviar notificação realtime para o estabelecimento
      const establishment = db.resolveEstablishment(currentDelivery.establishmentId);
      if (establishment && user) {
        realtimeGps.sendChatNotification({
          fromUserId: user.id,
          fromUserName: user.name,
          toUserId: establishment.id, // Estabelecimento como destinatário
          message: text,
          timestamp: now.getTime(),
          type: 'delivery_chat',
          entityId: customerChatDeliveryId
        });
      }
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
      alert('Erro ao enviar mensagem. Tente novamente.');
    }
  };

  const handleSaveNotes = async (deliveryId: string, updatedNotes: string) => {
    try {
      // Usar função otimizada para atualizar apenas 1 registro
      await db.updateSingleDelivery(deliveryId, {
        notes: updatedNotes
      });
    } catch (err) {
      console.error('Erro ao salvar anotações:', err);
      alert('Erro ao salvar anotações. Tente novamente.');
    }
  };

  const handleSaveScheduleChat = (scheduleId: string, updatedChat: string) => {
    const allSchedules = db.getSchedules();
    const updated = allSchedules.map(s => s.id === scheduleId ? {
      ...s,
      chat: updatedChat,
      updatedAt: new Date().toISOString()
    } : s);
    db.setSchedules(updated);
    loadData();
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const getShiftLabel = (shift: string) => {
    switch(shift) {
      case 'morning': return 'Manhã';
      case 'afternoon': return 'Tarde';
      case 'night': return 'Noite';
      default: return shift;
    }
  };

  const scheduledEstsToday = getScheduledEstablishmentsToday();
  const todaySchedule = schedules.find(s => isSameDayString(s.date, operationalTodayStr));
  const riderHistoryEsts = getRiderHistoryEstablishments();

  // Filtragem de Corridas de Hoje com Status e Tipo
  const filteredTodayDeliveries = todayDeliveries.filter(d => {
    if (deliveryStatusFilter !== 'all' && d.status !== deliveryStatusFilter) return false;

    const isSame = d.deliveryType === 'same_address' || Number(d.value) === 4 || Boolean(d.linkedOrderNumber);

    if (deliveryFeatureFilter === 'same_order_number') {
      const repeats = getOrderRepeatCount(d);
      if (repeats <= 1) return false;
    } else if (deliveryFeatureFilter === 'with_additional') {
      const hasAdd = Number(d.additionalValue || 0) > 0;
      if (!hasAdd) return false;
    } else if (deliveryFeatureFilter === 'linked') {
      if (!isSame) return false;
    } else if (deliveryFeatureFilter === 'standard') {
      if (isSame || (d.additionalValue && Number(d.additionalValue) > 0)) return false;
    }

    return true;
  });

  // Filtragem de Histórico com Turno Inteligente + Tipo
  const historyDeliveries = useMemo(() => {
    return deliveries.filter(d => {
      let matchesEst = true;
      if (historyEstFilter) {
        matchesEst = db.isSameEstablishment(d.establishmentId, historyEstFilter);
      }
      if (!matchesEst) return false;

      if (historyOrderNumberFilter.trim()) {
        const cleanNum = historyOrderNumberFilter.trim().toLowerCase().replace('#', '');
        const dNum = (d.orderNumber || '').toLowerCase().replace('#', '');
        if (!dNum.includes(cleanNum)) return false;
      }

      const isSame = d.deliveryType === 'same_address' || Number(d.value) === 4 || Boolean(d.linkedOrderNumber);

      if (deliveryFeatureFilter === 'same_order_number') {
        const repeats = getOrderRepeatCount(d);
        if (repeats <= 1) return false;
      } else if (deliveryFeatureFilter === 'with_additional') {
        const hasAdd = Number(d.additionalValue || 0) > 0;
        if (!hasAdd) return false;
      } else if (deliveryFeatureFilter === 'linked') {
        if (!isSame) return false;
      } else if (deliveryFeatureFilter === 'standard') {
        if (isSame || (d.additionalValue && Number(d.additionalValue) > 0)) return false;
      }

      if (filterMode === 'smart_shift') {
        if (!smartDate) return true;
        const opDate = getDeliveryOperationalDate(d.date, d.time);
        const isDateMatch = isSameDayString(opDate, smartDate) || isSameDayString(d.date, smartDate);
        if (!isDateMatch) return false;

        const [h] = (d.time || '12:00').split(':').map(Number);

        if (smartPeriod === 'night_shift') {
          return h >= 18 || h < 3;
        } else if (smartPeriod === 'morning_shift') {
          return h >= 6 && h < 12;
        } else if (smartPeriod === 'afternoon_shift') {
          return h >= 12 && h < 18;
        }
        return true;
      } else if (filterMode === 'date_range') {
        const matchesFrom = historyDateFrom ? d.date >= historyDateFrom : true;
        const matchesTo = historyDateTo ? d.date <= historyDateTo : true;
        return matchesFrom && matchesTo;
      }

      return true;
    });
  }, [deliveries, historyEstFilter, historyOrderNumberFilter, deliveryFeatureFilter, filterMode, smartDate, smartPeriod, historyDateFrom, historyDateTo]);

  // ✅ Log de debug para rastrear "sumiço" de corridas
  useEffect(() => {
    if (deliveries.length > 0) {
      const totalActive = deliveries.filter(d => d.status === 'active').length;
      
      // 🔍 DEBUG ESPECÍFICO: Rastrear corridas sumidas do dia 12/10/2026
      const missingOrders = ['1339', '1226', '4765', '9042'];
      const dateFilter = '2026-10-12';
      const allMissing = deliveries.filter(d => 
        d.date.startsWith(dateFilter) && 
        missingOrders.includes(d.orderNumber || '')
      );
      const filteredMissing = historyDeliveries.filter(d => 
        d.date.startsWith(dateFilter) && 
        missingOrders.includes(d.orderNumber || '')
      );
      
      console.log('🔍 RiderDashboard: Filtros aplicados', {
        totalDeliveries: deliveries.length,
        totalActive,
        filteredShown: historyDeliveries.length,
        filterMode,
        smartDate,
        smartPeriod,
        estFilter: historyEstFilter || 'all',
        orderFilter: historyOrderNumberFilter || 'all',
        featureFilter: deliveryFeatureFilter,
        // DEBUG corridas sumidas
        missingInAll: allMissing.map(d => d.orderNumber),
        missingInFiltered: filteredMissing.map(d => d.orderNumber),
        removedByFilter: allMissing.length - filteredMissing.length
      });
    }
  }, [deliveries.length, historyDeliveries.length, filterMode, smartDate, smartPeriod, historyEstFilter, historyOrderNumberFilter, deliveryFeatureFilter]);

  // 🎮 Carregar melhor pontuação do 2048 ao montar
  useEffect(() => {
    const savedScores = localStorage.getItem('game_2048_scores');
    if (savedScores) {
      const scores = JSON.parse(savedScores);
      setHighScores(scores);
      if (scores.length > 0) {
        setGameBestScore(scores[0].score);
      }
    }
  }, []);

  // 🎮 FUNÇÕES DO JOGO 2048
  const initGame = () => {
    const newBoard: (number | null)[][] = Array(4).fill(null).map(() => Array(4).fill(null));
    addRandomTile(newBoard);
    addRandomTile(newBoard);
    setGameBoard(newBoard);
    setGameScore(0);
    setGameOver(false);
    setGameWon(false);
    setGameStarted(true);
    setAnimatingCells(new Set());
    setMergingCells(new Set());
  };

  const addRandomTile = (board: (number | null)[][]) => {
    const emptyCells: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if (board[i][j] === null) emptyCells.push([i, j]);
      }
    }
    if (emptyCells.length > 0) {
      const [row, col] = emptyCells[Math.floor(Math.random() * emptyCells.length)];
      board[row][col] = Math.random() < 0.9 ? 2 : 4;
      // Adicionar animação de "pop" para nova célula
      setAnimatingCells(prev => new Set(prev).add(`${row}-${col}`));
      setTimeout(() => {
        setAnimatingCells(prev => {
          const next = new Set(prev);
          next.delete(`${row}-${col}`);
          return next;
        });
      }, 200);
    }
  };

  const moveLeft = (board: (number | null)[][]) => {
    let moved = false;
    let points = 0;
    const newMerging = new Set<string>();
    
    const newBoard = board.map((row, rowIndex) => {
      const filtered = row.filter(cell => cell !== null);
      const merged: (number | null)[] = [];
      let i = 0;
      while (i < filtered.length) {
        if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
          const value = filtered[i]! * 2;
          merged.push(value);
          points += value;
          // Marcar célula como fundindo
          newMerging.add(`${rowIndex}-${merged.length - 1}`);
          if (value === 2048 && !gameWon) setGameWon(true);
          i += 2;
          moved = true;
        } else {
          merged.push(filtered[i]);
          i++;
        }
      }
      while (merged.length < 4) merged.push(null);
      if (JSON.stringify(row) !== JSON.stringify(merged)) moved = true;
      return merged;
    });
    
    if (newMerging.size > 0) {
      setMergingCells(newMerging);
      setTimeout(() => setMergingCells(new Set()), 300);
    }
    
    return { board: newBoard, moved, points };
  };

  const rotateBoard = (board: (number | null)[][]) => {
    const newBoard: (number | null)[][] = Array(4).fill(null).map(() => Array(4).fill(null));
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        newBoard[j][3 - i] = board[i][j];
      }
    }
    return newBoard;
  };

  const move = (direction: 'left' | 'right' | 'up' | 'down') => {
    if (gameOver) return;
    
    let currentBoard = gameBoard.map(row => [...row]);
    let rotations = 0;

    if (direction === 'right') rotations = 2;
    else if (direction === 'up') rotations = 3;
    else if (direction === 'down') rotations = 1;

    for (let i = 0; i < rotations; i++) {
      currentBoard = rotateBoard(currentBoard);
    }

    const { board: movedBoard, moved, points } = moveLeft(currentBoard);

    for (let i = 0; i < (4 - rotations) % 4; i++) {
      currentBoard = rotateBoard(movedBoard);
    }

    if (moved) {
      addRandomTile(currentBoard);
      setGameBoard(currentBoard);
      const newScore = gameScore + points;
      setGameScore(newScore);
      
      if (newScore > gameBestScore) {
        setGameBestScore(newScore);
      }

      if (isGameOver(currentBoard)) {
        setGameOver(true);
        saveScore(newScore);
      }
    }
  };

  const isGameOver = (board: (number | null)[][]) => {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if (board[i][j] === null) return false;
        if (j < 3 && board[i][j] === board[i][j + 1]) return false;
        if (i < 3 && board[i][j] === board[i + 1][j]) return false;
      }
    }
    return true;
  };

  const saveScore = (finalScore: number) => {
    if (finalScore === 0) return;
    const newScore = {
      rider_name: user?.name || 'Anônimo',
      score: finalScore,
      date: new Date().toISOString()
    };
    const updatedScores = [...highScores, newScore]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
    setHighScores(updatedScores);
    localStorage.setItem('game_2048_scores', JSON.stringify(updatedScores));
  };

  const getTileColor = (value: number | null) => {
    if (!value) return 'bg-slate-200/50 border-2 border-slate-300';
    const colors: Record<number, string> = {
      2: 'bg-gradient-to-br from-amber-100 to-amber-200 text-slate-800 border-2 border-amber-300 shadow-amber-200',
      4: 'bg-gradient-to-br from-amber-200 to-amber-300 text-slate-800 border-2 border-amber-400 shadow-amber-300',
      8: 'bg-gradient-to-br from-orange-300 to-orange-400 text-white border-2 border-orange-500 shadow-orange-400',
      16: 'bg-gradient-to-br from-orange-400 to-orange-500 text-white border-2 border-orange-600 shadow-orange-500',
      32: 'bg-gradient-to-br from-red-400 to-red-500 text-white border-2 border-red-600 shadow-red-500',
      64: 'bg-gradient-to-br from-red-500 to-red-600 text-white border-2 border-red-700 shadow-red-600',
      128: 'bg-gradient-to-br from-yellow-300 to-yellow-400 text-white border-2 border-yellow-500 shadow-yellow-400 animate-pulse',
      256: 'bg-gradient-to-br from-yellow-400 to-yellow-500 text-white border-2 border-yellow-600 shadow-yellow-500 animate-pulse',
      512: 'bg-gradient-to-br from-yellow-500 to-amber-600 text-white border-2 border-yellow-700 shadow-yellow-600 animate-pulse',
      1024: 'bg-gradient-to-br from-emerald-400 to-emerald-500 text-white border-2 border-emerald-600 shadow-emerald-500 animate-pulse',
      2048: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-2 border-emerald-700 shadow-emerald-600 animate-pulse',
      4096: 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white border-2 border-indigo-700 shadow-indigo-600 animate-pulse',
      8192: 'bg-gradient-to-br from-purple-500 to-pink-600 text-white border-2 border-purple-700 shadow-purple-600 animate-pulse'
    };
    return colors[value] || 'bg-gradient-to-br from-purple-600 to-pink-700 text-white border-2 border-purple-800 animate-pulse';
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;
    
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX > 30) move('right');
      else if (deltaX < -30) move('left');
    } else {
      if (deltaY > 30) move('down');
      else if (deltaY < -30) move('up');
    }
    
    touchStartRef.current = null;
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!gameStarted || gameOver) return;
    if (e.key === 'ArrowLeft') move('left');
    else if (e.key === 'ArrowRight') move('right');
    else if (e.key === 'ArrowUp') move('up');
    else if (e.key === 'ArrowDown') move('down');
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameStarted, gameOver, gameBoard, gameScore]);

  const historyTotalEarnings = historyDeliveries
    .filter(d => d.status === 'active')
    .reduce((sum, d) => sum + getRiderNetForDelivery(d), 0); // ✅ CORRIGIDO: Usa getRiderNet que desconta taxa

  // --- LÓGICA DO HISTÓRICO DE GANHOS ---
  const getEarningsDateBounds = (): { start: string; end: string; label: string } => {
    const now = new Date();
    if (earningsPeriodMode === 'today') {
      const todayStr = db.getOperationalDateString();
      return { start: todayStr, end: todayStr, label: 'Hoje (Turno Atual)' };
    }

    if (earningsPeriodMode === 'this_week') {
      const monStr = getThisMonday();
      const [y, m, d] = monStr.split('-').map(Number);
      const sun = new Date(y, m - 1, d + 6);
      const sunStr = `${sun.getFullYear()}-${String(sun.getMonth() + 1).padStart(2, '0')}-${String(sun.getDate()).padStart(2, '0')}`;
      return { start: monStr, end: sunStr, label: 'Esta Semana' };
    }

    if (earningsPeriodMode === 'last_week') {
      const monStr = getThisMonday();
      const [y, m, d] = monStr.split('-').map(Number);
      const lastMon = new Date(y, m - 1, d - 7);
      const lastSun = new Date(y, m - 1, d - 1);
      const lastMonStr = `${lastMon.getFullYear()}-${String(lastMon.getMonth() + 1).padStart(2, '0')}-${String(lastSun.getDate()).padStart(2, '0')}`;
      const lastSunStr = `${lastSun.getFullYear()}-${String(lastSun.getMonth() + 1).padStart(2, '0')}-${String(lastSun.getDate()).padStart(2, '0')}`;
      return { start: lastMonStr, end: lastSunStr, label: 'Semana Passada' };
    }

    if (earningsPeriodMode === 'this_month') {
      const y = now.getFullYear();
      const m = now.getMonth();
      const startStr = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(y, m + 1, 0).getDate();
      const endStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      return { start: startStr, end: endStr, label: 'Este Mês' };
    }

    return {
      start: earningsCustomFrom || '1970-01-01',
      end: earningsCustomTo || '2099-12-31',
      label: 'Período Personalizado'
    };
  };

  const earningsBounds = getEarningsDateBounds();

  const filteredEarningsDeliveries = deliveries.filter(d => {
    if (d.status !== 'active') return false;

    if (d.date < earningsBounds.start || d.date > earningsBounds.end) return false;

    if (earningsEstFilter && !db.isSameEstablishment(d.establishmentId, earningsEstFilter)) return false;

    if (earningsPaidFilter === 'unpaid' && d.paid) return false;
    if (earningsPaidFilter === 'paid' && !d.paid) return false;

    const isSame = d.deliveryType === 'same_address' || Number(d.value) === 4 || Boolean(d.linkedOrderNumber);

    if (earningsFeatureFilter === 'same_order_number') {
      const repeats = getOrderRepeatCount(d);
      if (repeats <= 1) return false;
    } else if (earningsFeatureFilter === 'with_additional') {
      const hasAdd = Number(d.additionalValue || 0) > 0;
      if (!hasAdd) return false;
    } else if (earningsFeatureFilter === 'linked') {
      if (!isSame) return false;
    } else if (earningsFeatureFilter === 'standard') {
      if (isSame || (d.additionalValue && Number(d.additionalValue) > 0)) return false;
    }

    return true;
  });

  const isAllEarningsPaid = filteredEarningsDeliveries.length > 0 && filteredEarningsDeliveries.every(d => d.paid);

  const filteredNeighborhoods = NEIGHBORHOOD_RATES.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(rateSearch.toLowerCase().trim());
    const matchesPrice = ratePriceFilter === 'all' || item.price === ratePriceFilter;
    return matchesSearch && matchesPrice;
  });

  const uniquePrices = Array.from(new Set(NEIGHBORHOOD_RATES.map(item => item.price))).sort((a, b) => a - b);

  const activeNotesDelivery = deliveries.find(d => d.id === notesDeliveryId) || null;
  const activeCustomerChatDelivery = deliveries.find(d => d.id === customerChatDeliveryId) || null;
  const activeScheduleChat = schedules.find(s => s.id === activeScheduleChatId) || null;

  const setSmartDateToToday = () => {
    setSmartDate(db.getOperationalDateString());
  };

  const setSmartDateToYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    setSmartDate(db.getOperationalDateString(d));
  };

  const isSameAddress = launchForm.deliveryType === 'same_address';
  const isPaymentOnDelivery = launchForm.paymentMethod !== 'already_paid';

  const renderPaymentBadge = (delivery: Delivery) => {
    const pm = delivery.paymentMethod || 'already_paid';
    if (pm === 'already_paid') return null;

    const amountStr = delivery.orderCollectionAmount ? `R$ ${Number(delivery.orderCollectionAmount).toFixed(2)}` : '';
    const changeStr = delivery.changeFor ? ` (Troco p/ R$ ${Number(delivery.changeFor).toFixed(2)})` : '';

    if (pm === 'money') {
      return (
        <div className="bg-emerald-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm border border-emerald-400">
          <Banknote className="h-3.5 w-3.5 flex-shrink-0" />
          <span>COBRAR EM DINHEIRO: {amountStr}{changeStr}</span>
        </div>
      );
    }

    if (pm === 'card_debit') {
      return (
        <div className="bg-blue-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm border border-blue-400">
          <CreditCard className="h-3.5 w-3.5 flex-shrink-0" />
          <span>COBRAR NO DÉBITO: {amountStr} (LEVAR MAQUININHA)</span>
        </div>
      );
    }

    if (pm === 'card_credit') {
      return (
        <div className="bg-indigo-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm border border-indigo-400">
          <CreditCard className="h-3.5 w-3.5 flex-shrink-0" />
          <span>COBRAR NO CRÉDITO: {amountStr} (LEVAR MAQUININHA)</span>
        </div>
      );
    }

    if (pm === 'pix_delivery') {
      return (
        <div className="bg-teal-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm border border-teal-400">
          <QrCode className="h-3.5 w-3.5 flex-shrink-0" />
          <span>COBRAR NO PIX: {amountStr}</span>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16 relative">
      <ChatToastBanner toast={activeToast} onClose={() => setActiveToast(null)} />
      
      {/* Modal de Termos de Uso - Aparece apenas uma vez */}
      <TermsOfServiceModal
        isOpen={showTermsModal}
        onAccept={handleAcceptTerms}
        userRole="rider"
        userName={user?.name || ''}
      />

      <header className="bg-indigo-600 text-white shadow-md sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <p className="text-xs text-indigo-200">Olá, bem-vindo!</p>
            <h1 className="text-lg font-bold truncate max-w-[200px] sm:max-w-none">{user?.name}</h1>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleInstallPwa}
              className="bg-indigo-700 hover:bg-indigo-800 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1 transition-colors"
              title="Instalar App na Tela Inicial para GPS contínuo"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Instalar App</span>
            </button>
            <button
              onClick={() => {
                const scheduled = getScheduledEstablishmentsToday();
                if (scheduled.length === 0) {
                  alert('Acesso restrito: Você não possui nenhuma escala ativa para o dia de hoje.\n\nPara lançar corridas, solicite ao administrador ou ao gerente da sua loja a sua inclusão na escala.');
                  return;
                }
                setEditingDelivery(null);
                setLaunchForm({ establishmentId: scheduled[0].id, value: '8.00', orderNumber: '', notes: '', deliveryType: 'standard', additionalValue: '', additionalReason: '', linkedOrderNumber: '', paymentMethod: 'already_paid', orderCollectionAmount: '', changeFor: '' });
                setShowLaunchModal(true);
              }}
              className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1 transition-colors shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Lançar Corrida</span>
            </button>
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-indigo-700 rounded-full transition-colors flex items-center space-x-1 text-sm"
            >
              <LogOut className="h-5 w-5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 mt-6">
        {/* ✅ BOTÃO DISCRETO PARA HABILITAR GPS EM BACKGROUND */}
        <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg mb-4 shadow-sm">
          <div className="flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-xs text-blue-800 mb-2">
                Para o GPS continuar funcionando em segundo plano, clique abaixo:
              </p>
              <button
                onClick={async () => {
                  try {
                    console.log('🔘 Botão clicado - iniciando verificação...');
                    
                    const result = await BatteryOptimization.check();
                    console.log('✅ Check result:', result);
                    
                    if (!result.isWhitelisted) {
                      console.log('⚠️ Não está na whitelist - solicitando...');
                      await BatteryOptimization.request();
                      alert('✅ Solicitação enviada! Selecione "Sim" ou "Não otimizar" na próxima tela.');
                    } else {
                      console.log('✅ Já está na whitelist');
                      alert('✅ GPS já está configurado corretamente! Pode usar o app normalmente.');
                    }
                  } catch (error: any) {
                    console.error('❌ Erro ao solicitar whitelist:', error);
                    alert('Configure manualmente:\nConfigurações → Bateria → Otimização → MotoHub → Não otimizar\n\nErro: ' + (error?.message || 'Desconhecido'));
                  }
                }}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium py-2 px-3 rounded transition-colors flex items-center justify-center space-x-1.5"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Habilitar GPS Permanente</span>
              </button>
            </div>
          </div>
        </div>
        
        <div className="bg-emerald-50 border-l-4 border-emerald-600 p-4 rounded-xl mb-6 flex items-start gap-3 shadow-sm">
          <ShieldAlert className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-bold text-emerald-900">Rastreamento Contínuo Ativo</h4>
            <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
              Sua localização continua sendo transmitida para a loja em tempo real.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 bg-white rounded-xl p-1 shadow-sm mb-6 border border-slate-200 gap-1 text-xs sticky top-[68px] z-20">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 transition-colors ${
              activeTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Início</span>
          </button>
          
          <button
            onClick={() => setActiveTab('confirmation')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 transition-colors ${
              activeTab === 'confirmation' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Confirmação</span>
          </button>

          <button
            onClick={() => setActiveTab('schedules')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 transition-colors ${
              activeTab === 'schedules' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calendar className="h-4 w-4" />
            <span>Escalas</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 transition-colors ${
              activeTab === 'history' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="h-4 w-4" />
            <span>Histórico ({deliveries.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('earnings')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 transition-colors ${
              activeTab === 'earnings' ? 'bg-emerald-600 text-white shadow-sm' : 'text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100/70'
            }`}
          >
            <Wallet className="h-4 w-4" />
            <span>Ganhos</span>
          </button>

          <button
            onClick={() => setActiveTab('rates')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 transition-colors ${
              activeTab === 'rates' ? 'bg-amber-500 text-slate-950 shadow-sm font-black' : 'text-amber-800 bg-amber-50/50 hover:bg-amber-100/70'
            }`}
          >
            <Tag className="h-4 w-4" />
            <span>Tarifas</span>
          </button>

          <button
            onClick={() => setActiveTab('game')}
            className={`py-2.5 font-bold rounded-lg flex items-center justify-center space-x-1 relative ${
              activeTab === 'game' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>Passa Tempo</span>
          </button>
        </div>

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex items-center space-x-4">
                <div className="p-3 bg-emerald-100 text-emerald-600 rounded-lg">
                  <DollarSign className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium uppercase">Total Faturado Hoje</p>
                  <p className="text-2xl font-bold text-slate-800">R$ {todayNetEarnings.toFixed(2)}</p>
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex items-center space-x-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium uppercase">Corridas de Hoje</p>
                  <p className="text-2xl font-bold text-slate-800">
                    {todayDeliveries.length}
                  </p>
                </div>
              </div>
            </div>

            {todaySchedule ? (
              (() => {
                const est = resolveEst(todaySchedule.establishmentId);
                return (
                  <div className="bg-indigo-600 text-white p-5 rounded-2xl shadow-lg space-y-4 relative overflow-hidden">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="bg-indigo-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider mb-2 inline-block">
                          Escala de Hoje
                        </span>
                        <h3 className="text-xl font-extrabold mt-2">{est?.name || 'Estabelecimento'}</h3>
                        <p className="text-xs text-indigo-100 flex items-center gap-1 mt-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>Turno da {getShiftLabel(todaySchedule.shift)} ({todaySchedule.startTime} - {todaySchedule.endTime})</span>
                        </p>
                      </div>
                      <button
                        onClick={() => setActiveScheduleChatId(todaySchedule.id)}
                        className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold"
                        title="Chat do Turno"
                      >
                        <MessageSquare className="h-4 w-4" />
                        <span>Chat</span>
                      </button>
                    </div>

                    {est?.address && (
                      <div className="bg-white/10 p-3.5 rounded-xl flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2">
                          <MapPin className="h-5 w-5 text-indigo-200 flex-shrink-0 mt-0.5" />
                          <div className="text-xs text-indigo-50">
                            <p className="font-bold">{est.address.street}, {est.address.number}</p>
                            <p>{est.address.neighborhood} • {est.address.city}/{est.address.state}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-amber-800">
                <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm">Sem Escala para Hoje</p>
                  <p className="text-xs text-amber-700 mt-0.5">Você não está escalado em nenhum estabelecimento hoje. Para lançar corridas, solicite sua escala ao gerente ou administrador.</p>
                </div>
              </div>
            )}

            {/* SEÇÃO: CORRIDAS DE HOJE */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5 text-indigo-600" />
                  <span>Corridas de Hoje ({todayDeliveries.length})</span>
                </h3>
                
                <div className="flex items-center space-x-2 flex-wrap gap-y-2">
                  <select
                    value={deliveryFeatureFilter}
                    onChange={(e) => setDeliveryFeatureFilter(e.target.value as any)}
                    className="px-2.5 py-1.5 border border-purple-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 bg-purple-50/70 font-bold text-purple-900"
                  >
                    <option value="all">Todos os Tipos</option>
                    <option value="same_order_number">👯‍♂️ Pedidos com Mesmo Nº (Repetidos)</option>
                    <option value="with_additional">✨ Com Adicional</option>
                    <option value="linked">🔗 Vinculadas (Mesmo Local)</option>
                    <option value="standard">Padrão</option>
                  </select>

                  <select
                    value={deliveryStatusFilter}
                    onChange={(e) => setDeliveryStatusFilter(e.target.value as any)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-slate-50 font-semibold text-slate-700"
                  >
                    <option value="all">Todas ({todayDeliveries.length})</option>
                    <option value="active">Aprovadas ({todayDeliveries.filter(d => d.status === 'active').length})</option>
                    <option value="pending">Pendentes ({todayDeliveries.filter(d => d.status === 'pending').length})</option>
                    <option value="rejected">Rejeitadas ({todayDeliveries.filter(d => d.status === 'rejected').length})</option>
                    <option value="cancelled">Canceladas ({todayDeliveries.filter(d => d.status === 'cancelled').length})</option>
                  </select>
                </div>
              </div>

              {filteredTodayDeliveries.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p>Nenhuma corrida lançada hoje com este filtro.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredTodayDeliveries.map((delivery) => {
                    const est = resolveEst(delivery.establishmentId);
                    const hasNotes = Boolean(delivery.notes && delivery.notes.trim());
                    const notesCount = delivery.notes ? delivery.notes.split('\n').filter(l => l.trim()).length : 0;
                    const isSame = delivery.deliveryType === 'same_address' || Number(delivery.value) === 4 || Boolean(delivery.linkedOrderNumber);
                    const hasAdditional = Number(delivery.additionalValue || 0) > 0;
                    const repeatCount = getOrderRepeatCount(delivery);

                    return (
                      <div key={delivery.id} className={`py-3.5 space-y-2 ${repeatCount > 1 ? 'bg-amber-50/30 p-3 rounded-xl border border-amber-200' : ''} ${isSame ? 'bg-purple-50/40 p-3 rounded-xl border border-purple-100' : ''}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1.5 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              {delivery.orderNumber && (
                                <span className="bg-indigo-600 text-white text-xs font-black px-2.5 py-1 rounded-lg shadow-sm flex-shrink-0 tracking-wide">
                                  #{delivery.orderNumber}
                                </span>
                              )}
                              <p className="font-bold text-slate-800 text-sm">{est?.name || 'Estabelecimento'}</p>

                              {repeatCount > 1 && (
                                <span className="bg-amber-500 text-slate-950 text-[9px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-xs border border-amber-600 animate-pulse">
                                  <Copy className="h-2.5 w-2.5" />
                                  <span>Nº Repetido ({repeatCount}x)</span>
                                </span>
                              )}

                              {isSame && (
                                <span className="bg-purple-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                                  <Link2 className="h-3 w-3" />
                                  <span>Mesmo Endereço {delivery.linkedOrderNumber ? `(Pedido #${delivery.linkedOrderNumber})` : ''}</span>
                                </span>
                              )}

                              {hasAdditional && (
                                <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <Sparkles className="h-3 w-3 text-amber-600" />
                                  <span>
                                    + R$ {Number(delivery.additionalValue).toFixed(2)}
                                    {delivery.additionalReason ? ` (${delivery.additionalReason})` : ' Extra'}
                                  </span>
                                </span>
                              )}

                              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                delivery.status === 'active' 
                                  ? 'bg-emerald-100 text-emerald-800' 
                                  : delivery.status === 'pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : delivery.status === 'rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-slate-100 text-slate-800'
                              }`}>
                                {delivery.status === 'active' && 'Aprovada'}
                                {delivery.status === 'pending' && 'Pendente'}
                                {delivery.status === 'rejected' && 'Rejeitada'}
                                {delivery.status === 'cancelled' && 'Cancelada'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 flex items-center space-x-1">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              <span>Horário: {delivery.time}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end flex-shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                            <button
                              onClick={() => setNotesDeliveryId(delivery.id)}
                              className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 text-xs font-extrabold ${
                                hasNotes 
                                  ? 'bg-amber-400 hover:bg-amber-500 text-amber-950 border border-amber-500 shadow-md ring-2 ring-amber-300' 
                                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                              }`}
                              title="Observações da Corrida"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              <span>Observações</span>
                              {hasNotes && (
                                <span className="bg-amber-950 text-amber-300 text-[10px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                                  {notesCount}
                                </span>
                              )}
                            </button>

                            {(delivery.status === 'active' || delivery.status === 'pending') && (
                              <button
                                onClick={() => {
                                  setCustomerChatDeliveryId(delivery.id);
                                  // Remove badge ao abrir chat
                                  setUnreadDeliveryChats(prev => {
                                    const next = new Set(prev);
                                    next.delete(delivery.id);
                                    return next;
                                  });
                                }}
                                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 text-xs font-bold relative ${
                                  unreadDeliveryChats.has(delivery.id)
                                    ? 'bg-emerald-400 hover:bg-emerald-500 text-emerald-950 border border-emerald-500 shadow-md ring-2 ring-emerald-300 animate-pulse'
                                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                }`}
                                title={unreadDeliveryChats.has(delivery.id) ? "Nova mensagem no chat!" : "Chat com Cliente"}
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                                <span>Chat Cliente</span>
                                {unreadDeliveryChats.has(delivery.id) && (
                                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full animate-bounce">
                                    !
                                  </span>
                                )}
                              </button>
                            )}

                            <button
                              onClick={() => handleShareTracking(delivery.id)}
                              className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                                copiedId === delivery.id 
                                  ? 'bg-emerald-100 text-emerald-800' 
                                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                              }`}
                              title="Compartilhar Link de Rastreamento"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>{copiedId === delivery.id ? 'Copiado!' : 'Rastreio'}</span>
                            </button>

                            <span className={`font-black text-sm ml-auto sm:ml-0 ${delivery.status === 'active' ? 'text-emerald-600' : 'text-slate-400'}`}>
                              R$ {Number(delivery.value || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {renderPaymentBadge(delivery)}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 🆕 ABA: CONFIRMAÇÃO DE PEDIDOS iFood */}
        <div className={activeTab === 'confirmation' ? '' : 'hidden'}>
          <div className="space-y-4">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              {/* Header com título e botão de recarregar */}
              <div className="bg-gradient-to-r from-red-600 to-red-700 px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-white rounded-lg p-2">
                    <CheckCircle2 className="h-6 w-6 text-red-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Confirmação de Pedidos iFood
                    </h2>
                    <p className="text-xs text-red-100 mt-0.5">
                      Confirme entregas de forma rápida e prática
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIframeKey(prev => prev + 1)}
                  className="px-4 py-2.5 bg-white hover:bg-red-50 text-red-600 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-lg"
                  title="Recarregar página"
                >
                  <RotateCw className="h-4 w-4" />
                  <span>Recarregar</span>
                </button>
              </div>

              {/* Container do iFrame */}
              <div className="relative bg-white">
                <iframe
                  key={iframeKey}
                  src={IFOOD_CONFIRMATION_URL}
                  className="w-full h-[calc(100vh-280px)] min-h-[600px] bg-white border-0"
                  title="Confirmação de Pedidos iFood"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
                  allow="clipboard-read; clipboard-write"
                />
              </div>
            </div>

            {/* Info rápida */}
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <div className="flex items-center gap-2">
                <div className="bg-red-100 rounded-full p-1.5">
                  <CheckCircle2 className="h-4 w-4 text-red-600" />
                </div>
                <p className="text-xs text-red-800 font-medium">
                  Use o botão <strong>"Recarregar"</strong> para atualizar a lista de pedidos pendentes
                </p>
              </div>
            </div>
            </div>
            </div>

        {activeTab === 'schedules' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-indigo-600" />
                <span>Minhas Escalas de Trabalho (Próximos 30 dias)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Filtrar por Estabelecimento</label>
                  <select
                    value={scheduleEstFilter}
                    onChange={(e) => setScheduleEstFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                  >
                    <option value="">Todos os Estabelecimentos</option>
                    {riderHistoryEsts.map(est => (
                      <option key={est.id} value={est.id}>{est.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Filtrar por Data</label>
                  <input
                    type="date"
                    value={scheduleDateFilter}
                    onChange={(e) => setScheduleDateFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {filteredFutureSchedules.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <Calendar className="h-10 w-10 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm font-medium">Nenhuma escala futura encontrada.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredFutureSchedules.map((sch) => {
                    const est = resolveEst(sch.establishmentId);
                    const isToday = sch.date === operationalTodayStr;

                    return (
                      <div 
                        key={sch.id}
                        className={`p-4 rounded-xl border transition-all ${
                          isToday 
                            ? 'bg-emerald-50 border-emerald-300 shadow-sm' 
                            : 'bg-white border-slate-200 hover:border-indigo-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              {isToday && (
                                <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                                  Hoje
                                </span>
                              )}
                              <h4 className="text-base font-bold text-slate-800">{est?.name || 'Estabelecimento'}</h4>
                            </div>

                            <p className="text-xs text-slate-600 flex items-center gap-1.5">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              <span>{new Date(sch.date + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                              <span className="text-slate-300">•</span>
                              <span className="font-bold text-indigo-600">Turno da {getShiftLabel(sch.shift)}</span>
                              <span className="text-slate-300">•</span>
                              <span className="font-mono text-slate-500">{sch.startTime}–{sch.endTime}</span>
                            </p>

                            {est?.address && (
                              <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                                <MapPin className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                                <span>{est.address.street}, {est.address.number} - {est.address.neighborhood}, {est.address.city}/{est.address.state}</span>
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 flex-wrap self-start sm:self-center">
                            <button
                              onClick={() => setActiveScheduleChatId(sch.id)}
                              className="p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
                              title="Chat do Turno"
                            >
                              <MessageSquare className="h-4 w-4" />
                              <span className="hidden sm:inline">Chat</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA: HISTÓRICO DE CORRIDAS */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <History className="h-5 w-5 text-indigo-600" />
                  <span>Histórico de Corridas ({deliveries.length})</span>
                </h2>
              </div>

              <>
                  <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                      <p className="text-xs font-black uppercase text-indigo-900 flex items-center gap-1.5 tracking-wider">
                        <Sparkles className="h-4 w-4 text-indigo-600" />
                        <span>FILTRO DE TURNO E PERÍODO</span>
                      </p>

                      <div className="flex items-center space-x-2">
                        <select
                          value={filterMode}
                          onChange={(e) => setFilterMode(e.target.value as any)}
                          className="px-3 py-1.5 bg-white border border-indigo-200 text-indigo-900 rounded-xl text-xs font-extrabold shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="smart_shift">✨ Turno Inteligente por Data</option>
                          <option value="date_range">📅 Intervalo de Datas</option>
                          <option value="all">🌐 Todas as Corridas</option>
                        </select>
                      </div>
                    </div>

                    {filterMode === 'smart_shift' && (
                      <div className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-indigo-950 uppercase">
                            Selecione o Turno:
                          </label>
                          <div className="flex items-center space-x-1.5">
                            <button
                              type="button"
                              onClick={setSmartDateToToday}
                              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors shadow-sm"
                            >
                              Hoje
                            </button>
                            <button
                              type="button"
                              onClick={setSmartDateToYesterday}
                              className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors"
                            >
                              Ontem
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">DATA BASE</label>
                            <input
                              type="date"
                              value={smartDate}
                              onChange={(e) => setSmartDate(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">PERÍODO / EXPEDIENTE</label>
                            <select
                              value={smartPeriod}
                              onChange={(e) => setSmartPeriod(e.target.value as any)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            >
                              <option value="all_shifts">Turno Completo (Manhã + Tarde + Noite/Madrugada)</option>
                              <option value="night_shift">Turno Noite / Madrugada (18h00 às 02h59)</option>
                              <option value="morning_shift">Turno Manhã (06h00 às 11h59)</option>
                              <option value="afternoon_shift">Turno Tarde (12h00 às 17h59)</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {filterMode === 'date_range' && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">De (Data Inicial)</label>
                          <input
                            type="date"
                            value={historyDateFrom}
                            onChange={(e) => setHistoryDateFrom(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Até (Data Final)</label>
                          <input
                            type="date"
                            value={historyDateTo}
                            onChange={(e) => setHistoryDateTo(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-slate-200">
                      <div>
                        <label className="block text-[10px] font-bold text-purple-700 uppercase mb-1 flex items-center gap-1">
                          <Link2 className="h-3 w-3" />
                          <span>Tipo / Adicional</span>
                        </label>
                        <select
                          value={deliveryFeatureFilter}
                          onChange={(e) => setDeliveryFeatureFilter(e.target.value as any)}
                          className="w-full px-3 py-2 border border-purple-300 bg-purple-50/50 rounded-xl text-xs font-bold text-purple-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        >
                          <option value="all">Todos os Tipos</option>
                          <option value="same_order_number">👯‍♂️ Pedidos com Mesmo Nº (Repetidos)</option>
                          <option value="with_additional">✨ Com Adicional</option>
                          <option value="linked">🔗 Vinculadas (Mesmo Endereço)</option>
                          <option value="standard">Padrão</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-indigo-700 uppercase mb-1 flex items-center gap-1">
                          <Hash className="h-3 w-3" />
                          <span>Nº do Pedido</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Ex: 1042"
                            value={historyOrderNumberFilter}
                            onChange={(e) => setHistoryOrderNumberFilter(e.target.value)}
                            className="w-full pl-8 pr-3 py-2 border border-indigo-200 bg-indigo-50/50 rounded-xl text-xs font-bold text-indigo-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <Hash className="h-3.5 w-3.5 text-indigo-400 absolute left-2.5 top-2.5" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Estabelecimento
                        </label>
                        <select
                          value={historyEstFilter}
                          onChange={(e) => setHistoryEstFilter(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="">Todos os Estabelecimentos</option>
                          {riderHistoryEsts.map(est => (
                            <option key={est.id} value={est.id}>{est.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                    <div>
                      <p className="text-xs text-indigo-600 font-bold uppercase">Corridas Filtradas</p>
                      <p className="text-xl font-extrabold text-slate-800 mt-0.5">{historyDeliveries.length}</p>
                    </div>
                    <div>
                      <p className="text-xs text-emerald-600 font-bold uppercase">Faturamento Total</p>
                      <p className="text-xl font-extrabold text-emerald-700 mt-0.5">R$ {historyTotalEarnings.toFixed(2)}</p>
                    </div>
                  </div>

                  {historyDeliveries.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">
                      <p className="text-sm font-medium">Nenhum registro encontrado para este filtro.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="divide-y divide-slate-100">
                        {historyDeliveries.slice(0, historyDisplayLimit).map((del) => {
                          const est = resolveEst(del.establishmentId);
                          const hasNotes = Boolean(del.notes && del.notes.trim());
                          const notesCount = del.notes ? del.notes.split('\n').filter(l => l.trim()).length : 0;
                          const isSame = del.deliveryType === 'same_address' || Number(del.value) === 4 || Boolean(del.linkedOrderNumber);
                          const hasAdditional = Number(del.additionalValue || 0) > 0;
                          const repeatCount = getOrderRepeatCount(del);

                          return (
                            <div key={del.id} className={`py-3.5 space-y-2 ${repeatCount > 1 ? 'bg-amber-50/30 p-3 rounded-xl border border-amber-200' : ''} ${isSame ? 'bg-purple-50/30 p-3 rounded-xl' : ''}`}>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 px-2 rounded-lg">
                                <div className="space-y-1.5 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {del.orderNumber && (
                                      <span className="bg-indigo-600 text-white text-xs font-black px-2.5 py-1 rounded-lg shadow-sm flex-shrink-0 tracking-wide">
                                        #{del.orderNumber}
                                      </span>
                                    )}
                                    <p className="font-bold text-slate-800 text-sm">{est?.name || 'Estabelecimento'}</p>

                                    {repeatCount > 1 && (
                                      <span className="bg-amber-500 text-slate-950 text-[9px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-xs border border-amber-600 animate-pulse">
                                        <Copy className="h-2.5 w-2.5" />
                                        <span>Nº Repetido ({repeatCount}x)</span>
                                      </span>
                                    )}

                                    {isSame && (
                                      <span className="bg-purple-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                                        <Link2 className="h-3 w-3" />
                                        <span>Mesmo Endereço {del.linkedOrderNumber ? `(#${del.linkedOrderNumber})` : ''}</span>
                                      </span>
                                    )}

                                    {hasAdditional && (
                                      <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                                        <Sparkles className="h-3 w-3 text-amber-600" />
                                        <span>
                                          + R$ {Number(del.additionalValue).toFixed(2)}
                                          {del.additionalReason ? ` (${del.additionalReason})` : ' Extra'}
                                        </span>
                                      </span>
                                    )}

                                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                      del.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                    }`}>
                                      {del.status === 'active' ? 'Aprovada' : del.status === 'pending' ? 'Pendente' : 'Cancelada'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-400">
                                    Data: <strong className="text-slate-600">{new Date(del.date + 'T00:00:00').toLocaleDateString('pt-BR')}</strong> às {del.time}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 justify-between sm:justify-end flex-shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                                  <button
                                    onClick={() => setNotesDeliveryId(del.id)}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                                      hasNotes 
                                        ? 'bg-amber-400 hover:bg-amber-500 text-amber-950 border border-amber-500 shadow-md ring-2 ring-amber-300' 
                                        : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                                    }`}
                                  >
                                    <MessageSquare className="h-3.5 w-3.5" />
                                    <span>Observações</span>
                                    {hasNotes && (
                                      <span className="bg-amber-950 text-amber-300 text-[10px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                                        {notesCount}
                                      </span>
                                    )}
                                  </button>
                                  
                                  <button
                                    onClick={() => handleShareTracking(del.id)}
                                    className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                                      copiedId === del.id 
                                        ? 'bg-emerald-100 text-emerald-800' 
                                        : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                                    }`}
                                    title="Copiar Link de Rastreamento"
                                  >
                                    <Share2 className="h-3.5 w-3.5" />
                                    <span>{copiedId === del.id ? 'Copiado!' : 'Rastreio'}</span>
                                  </button>

                                  <span className={`font-black text-sm ${del.status === 'active' ? 'text-emerald-600' : 'text-slate-400 line-through'}`}>
                                    R$ {Number(del.value || 0).toFixed(2)}
                                  </span>
                                </div>
                              </div>

                              {renderPaymentBadge(del)}
                            </div>
                          );
                        })}
                      </div>

                      {historyDeliveries.length > historyDisplayLimit && (
                        <div className="pt-3 text-center">
                          <button
                            onClick={() => setHistoryDisplayLimit(prev => prev + PAGE_SIZE)}
                            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-colors inline-flex items-center gap-1.5"
                          >
                            <ChevronDown className="h-4 w-4" />
                            <span>Carregar mais ({historyDeliveries.length - historyDisplayLimit} restantes)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
            </div>
          </div>
        )}

        {/* ABA: HISTÓRICO DE GANHOS DO MOTOBOY COM AS 5 MÉTRICAS */}
        {activeTab === 'earnings' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                    <Wallet className="h-6 w-6 text-emerald-600" />
                    <span>Histórico de Ganhos & Repasses</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Acompanhe seu faturamento com discriminação das 5 métricas financeiras
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={earningsFeatureFilter}
                    onChange={(e) => setEarningsFeatureFilter(e.target.value as any)}
                    className="px-3 py-1.5 border border-purple-300 rounded-xl text-xs font-bold text-purple-900 bg-purple-50 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  >
                    <option value="all">Todos os Tipos</option>
                    <option value="same_order_number">👯‍♂️ Pedidos com Mesmo Nº (Repetidos)</option>
                    <option value="with_additional">✨ Com Adicional</option>
                    <option value="linked">🔗 Vinculadas</option>
                    <option value="standard">Padrão</option>
                  </select>

                  <select
                    value={earningsPaidFilter}
                    onChange={(e) => setEarningsPaidFilter(e.target.value as any)}
                    className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="all">Todas as Corridas</option>
                    <option value="unpaid">A Repassar (Pendentes)</option>
                    <option value="paid">Já Pagas (Baixadas)</option>
                  </select>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <span className="text-xs font-black uppercase text-indigo-900 flex items-center gap-1.5 tracking-wider">
                    <Filter className="h-4 w-4 text-emerald-600" />
                    <span>Período Selecionado: {earningsBounds.label}</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => setEarningsPeriodMode('this_week')}
                    className={`py-2 rounded-xl text-xs font-black transition-all border ${
                      earningsPeriodMode === 'this_week' 
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    📅 Esta Semana
                  </button>

                  <button
                    type="button"
                    onClick={() => setEarningsPeriodMode('last_week')}
                    className={`py-2 rounded-xl text-xs font-black transition-all border ${
                      earningsPeriodMode === 'last_week' 
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    ⏮️ Semana Passada
                  </button>

                  <button
                    type="button"
                    onClick={() => setEarningsPeriodMode('today')}
                    className={`py-2 rounded-xl text-xs font-black transition-all border ${
                      earningsPeriodMode === 'today' 
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    ⚡ Hoje (Turno)
                  </button>

                  <button
                    type="button"
                    onClick={() => setEarningsPeriodMode('this_month')}
                    className={`py-2 rounded-xl text-xs font-black transition-all border ${
                      earningsPeriodMode === 'this_month' 
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    📆 Este Mês
                  </button>

                  <button
                    type="button"
                    onClick={() => setEarningsPeriodMode('custom')}
                    className={`py-2 rounded-xl text-xs font-black transition-all border ${
                      earningsPeriodMode === 'custom' 
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    🔍 Personalizado
                  </button>
                </div>

                {earningsPeriodMode === 'custom' && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Data Inicial</label>
                      <input
                        type="date"
                        value={earningsCustomFrom}
                        onChange={(e) => setEarningsCustomFrom(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Data Final</label>
                      <input
                        type="date"
                        value={earningsCustomTo}
                        onChange={(e) => setEarningsCustomTo(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200/60">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Filtrar por Estabelecimento
                  </label>
                  <select
                    value={earningsEstFilter}
                    onChange={(e) => setEarningsEstFilter(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-semibold"
                  >
                    <option value="">Todos os Meus Estabelecimentos</option>
                    {riderHistoryEsts.map(est => (
                      <option key={est.id} value={est.id}>{est.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <RiderFinancialMetricsCard
                riderName={user?.name || 'Motoboy'}
                riderPhone={user?.phone}
                deliveries={filteredEarningsDeliveries}
                isPaid={isAllEarningsPaid}
                showSettleButton={false}
                periodLabel={earningsBounds.label}
              />

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
                    <Receipt className="h-4 w-4 text-emerald-600" />
                    <span>Detalhamento das Corridas do Período ({filteredEarningsDeliveries.length})</span>
                  </h4>
                </div>

                {filteredEarningsDeliveries.length === 0 ? (
                  <div className="text-center py-10 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-400">
                    Nenhuma corrida aprovada neste período.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    {filteredEarningsDeliveries.map(del => {
                      const est = resolveEst(del.establishmentId);
                      const isSame = del.deliveryType === 'same_address' || Number(del.value) === 4 || Boolean(del.linkedOrderNumber);
                      const hasAdd = Number(del.additionalValue || 0) > 0;
                      const riderNetVal = getRiderNetForDelivery(del);
                      const repeatCount = getOrderRepeatCount(del);

                      return (
                        <div key={del.id} className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 transition-colors ${repeatCount > 1 ? 'border-l-4 border-l-amber-500 bg-amber-50/20' : ''}`}>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              {del.orderNumber && (
                                <span className="bg-indigo-600 text-white font-black text-[10px] px-2 py-0.5 rounded-md">
                                  #{del.orderNumber}
                                </span>
                              )}
                              <p className="font-extrabold text-slate-800 text-xs">{est?.name || 'Estabelecimento'}</p>

                              {repeatCount > 1 && (
                                <span className="bg-amber-500 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-0.5 shadow-xs border border-amber-600 animate-pulse">
                                  <Copy className="h-2.5 w-2.5" />
                                  <span>Nº Repetido ({repeatCount}x)</span>
                                </span>
                              )}

                              {isSame && (
                                <span className="bg-purple-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                                  <Link2 className="h-3 w-3" />
                                  <span>Mesmo Endereço {del.linkedOrderNumber ? `(#${del.linkedOrderNumber})` : '(R$ 4)'}</span>
                                </span>
                              )}

                              {hasAdd && (
                                <span className="bg-amber-100 text-amber-900 text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                                  + R$ {Number(del.additionalValue).toFixed(2)} {del.additionalReason ? `(${del.additionalReason})` : ''}
                                </span>
                              )}

                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                                del.paid ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-900'
                              }`}>
                                {del.paid ? 'Pago' : 'A Repassar'}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-400">
                              {new Date(del.date + 'T00:00:00').toLocaleDateString('pt-BR')} às {del.time}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 justify-between sm:justify-end">
                            <div className="text-right">
                              <p className="text-[10px] text-slate-400 font-bold">Bruto: R$ {Number(del.value).toFixed(2)}</p>
                              <p className="text-xs font-black text-emerald-600">Líquido: R$ {riderNetVal.toFixed(2)}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {activeTab === 'rates' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                    <Tag className="h-6 w-6 text-amber-500" />
                    <span>Tabela Informativa de Tarifas por Bairro</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Consulte os valores padrão das corridas de acordo com a localidade da entrega
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1.5 rounded-xl text-xs font-extrabold w-fit">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  <span>{filteredNeighborhoods.length} bairros listados</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Digite o nome do bairro para consultar o valor (Ex: Bodocongó, Cuités, Catolé)..."
                    value={rateSearch}
                    onChange={(e) => setRateSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-xs"
                  />
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                  {rateSearch && (
                    <button
                      onClick={() => setRateSearch('')}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[11px] font-black uppercase text-slate-500 mr-1">Faixa de Preço:</span>
                  <button
                    onClick={() => setRatePriceFilter('all')}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                      ratePriceFilter === 'all'
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm font-black'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Todos
                  </button>
                  {uniquePrices.map(price => (
                    <button
                      key={price}
                      onClick={() => setRatePriceFilter(price)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                        ratePriceFilter === price
                          ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm font-black'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      R$ {price.toFixed(2)}
                    </button>
                  ))}
                </div>
              </div>

              {filteredNeighborhoods.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 border border-slate-200 rounded-2xl text-slate-400 space-y-2">
                  <Tag className="h-10 w-10 mx-auto text-slate-300" />
                  <p className="text-sm font-medium">Nenhum bairro encontrado com o termo "{rateSearch}".</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {filteredNeighborhoods.map((item, idx) => {
                    const isHigh = item.price >= 12;
                    const isMedium = item.price === 10;
                    const isStandard = item.price === 8;

                    return (
                      <div 
                        key={idx}
                        className="bg-white border border-slate-200/90 hover:border-amber-400 p-3.5 rounded-2xl flex items-center justify-between shadow-xs transition-all hover:scale-[1.01]"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                          <div className={`p-2 rounded-xl flex-shrink-0 ${
                            isHigh ? 'bg-purple-100 text-purple-700' :
                            isMedium ? 'bg-blue-100 text-blue-700' :
                            isStandard ? 'bg-indigo-100 text-indigo-700' :
                            'bg-emerald-100 text-emerald-700'
                          }`}>
                            <MapPin className="h-4 w-4" />
                          </div>
                          <span className="font-extrabold text-slate-800 text-xs sm:text-sm truncate">
                            {item.name}
                          </span>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className={`text-xs sm:text-sm font-black px-2.5 py-1 rounded-xl shadow-xs border ${
                            isHigh ? 'bg-purple-50 text-purple-800 border-purple-200' :
                            isMedium ? 'bg-blue-50 text-blue-800 border-blue-200' :
                            isStandard ? 'bg-indigo-50 text-indigo-800 border-indigo-200' :
                            'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}>
                            R$ {item.price.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-amber-50/60 border border-amber-200/70 p-3.5 rounded-2xl text-[11px] text-amber-900 font-medium flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0" />
                <span>
                  Esta tabela de bairros serve como base de referência padrão para cobrança e lançamento das corridas.
                </span>
              </div>

            </div>
          </div>
        )}

        {/* 🎮 ABA: PASSA TEMPO - JOGO 2048 */}
        {activeTab === 'game' && (
          <div className="space-y-6">
            {/* Header do Jogo */}
            <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 p-6 rounded-xl shadow-lg text-white animate-pulse">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-white/30 p-3 rounded-lg backdrop-blur-sm">
                  <Sparkles className="h-8 w-8 animate-spin" style={{animationDuration: '3s'}} />
                </div>
                <div>
                  <h2 className="text-3xl font-black">🎮 2048 Delivery</h2>
                  <p className="text-white/90 text-sm font-bold">Junte os números e chegue no 2048!</p>
                </div>
              </div>
              
              {/* Placar e Melhor Pontuação */}
              <div className="flex gap-3 mt-4">
                <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg flex-1">
                  <p className="text-xs font-bold uppercase text-white/80">Pontuação</p>
                  <p className="text-2xl font-black">{gameScore}</p>
                </div>
                <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg flex-1">
                  <p className="text-xs font-bold uppercase text-white/80">Recorde</p>
                  <p className="text-2xl font-black">{gameBestScore}</p>
                </div>
              </div>
            </div>

            {!gameStarted ? (
              <>
                {/* Instruções */}
                <div className="bg-white p-6 rounded-xl shadow-sm border-2 border-orange-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <span className="text-2xl">📱</span>
                    <span>Como Jogar:</span>
                  </h3>
                  <div className="space-y-3 mb-6">
                    <div className="flex items-start gap-3 bg-amber-50 p-3 rounded-lg">
                      <div className="bg-amber-200 p-2 rounded-lg">
                        <span className="text-xl">👆</span>
                      </div>
                      <div>
                        <p className="font-bold text-slate-700">Deslize para Mover</p>
                        <p className="text-sm text-slate-600">Use as setas do teclado ou deslize na tela para mover as peças</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 bg-orange-50 p-3 rounded-lg">
                      <div className="bg-orange-200 p-2 rounded-lg">
                        <span className="text-xl">🔢</span>
                      </div>
                      <div>
                        <p className="font-bold text-slate-700">Junte Números Iguais</p>
                        <p className="text-sm text-slate-600">Quando dois números iguais se encontram, eles se somam!</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 bg-red-50 p-3 rounded-lg">
                      <div className="bg-red-200 p-2 rounded-lg">
                        <span className="text-xl">🏆</span>
                      </div>
                      <div>
                        <p className="font-bold text-slate-700">Objetivo: 2048</p>
                        <p className="text-sm text-slate-600">Continue juntando até formar o bloco 2048!</p>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={initGame}
                    className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 hover:from-amber-600 hover:via-orange-600 hover:to-red-600 text-white py-4 rounded-xl font-black text-xl shadow-xl transition-all transform hover:scale-105 animate-pulse"
                  >
                    🚀 JOGAR AGORA
                  </button>
                </div>

                {/* Ranking */}
                <div className="bg-white p-6 rounded-xl shadow-sm border-2 border-orange-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-orange-600" />
                    <span>🏆 Hall da Fama</span>
                  </h3>
                  
                  {highScores.length === 0 ? (
                    <div className="text-center py-8 text-slate-400">
                      <Sparkles className="h-12 w-12 mx-auto mb-3 text-slate-300 animate-bounce" />
                      <p className="text-sm font-bold">Nenhum recorde ainda!</p>
                      <p className="text-xs">Seja o primeiro campeão!</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {highScores.map((score, index) => (
                        <div 
                          key={index}
                          className={`flex items-center gap-3 p-3 rounded-lg transition-all hover:scale-105 ${
                            score.rider_name === user?.name 
                              ? 'bg-gradient-to-r from-amber-100 to-orange-100 border-2 border-orange-400 shadow-md' 
                              : 'bg-slate-50 border border-slate-200'
                          }`}
                        >
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-xl shadow-lg ${
                            index === 0 ? 'bg-gradient-to-br from-yellow-300 to-yellow-500 text-yellow-900 animate-pulse' :
                            index === 1 ? 'bg-gradient-to-br from-slate-300 to-slate-400 text-slate-700' :
                            index === 2 ? 'bg-gradient-to-br from-amber-600 to-amber-700 text-white' :
                            'bg-slate-200 text-slate-600'
                          }`}>
                            {index === 0 && '🥇'}
                            {index === 1 && '🥈'}
                            {index === 2 && '🥉'}
                            {index > 2 && (index + 1)}
                          </div>
                          <div className="flex-1">
                            <p className="font-black text-slate-800">{score.rider_name}</p>
                            <p className="text-xs text-slate-500 font-medium">
                              {new Date(score.date).toLocaleDateString('pt-BR', {day: '2-digit', month: 'short'})}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-3xl font-black bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                              {score.score}
                            </p>
                            <p className="text-xs text-slate-500 font-bold uppercase">pontos</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Tela do Jogo */
              <div className="bg-white p-4 sm:p-6 rounded-xl shadow-lg border-4 border-orange-300">
                
                {/* Botões de Controle */}
                <div className="flex justify-between items-center mb-4">
                  <button
                    onClick={() => {
                      setGameStarted(false);
                      setGameBoard([]);
                    }}
                    className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2 rounded-lg font-bold text-sm transition-all"
                  >
                    ← Voltar
                  </button>
                  <button
                    onClick={initGame}
                    className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-6 py-2 rounded-lg font-bold text-sm shadow-md transition-all transform hover:scale-105"
                  >
                    🔄 Novo Jogo
                  </button>
                </div>

                {/* Tabuleiro do Jogo */}
                <div 
                  className="bg-gradient-to-br from-amber-200 via-orange-200 to-red-200 p-3 sm:p-4 rounded-xl shadow-inner"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <style>{`
                    @keyframes slideIn {
                      from {
                        opacity: 0;
                        transform: scale(0);
                      }
                      to {
                        opacity: 1;
                        transform: scale(1);
                      }
                    }
                    
                    @keyframes merge {
                      0% {
                        transform: scale(1);
                      }
                      50% {
                        transform: scale(1.2);
                      }
                      100% {
                        transform: scale(1);
                      }
                    }
                    
                    @keyframes pop {
                      0% {
                        transform: scale(0);
                      }
                      50% {
                        transform: scale(1.15);
                      }
                      100% {
                        transform: scale(1);
                      }
                    }
                    
                    .tile-appear {
                      animation: pop 0.2s ease-out;
                    }
                    
                    .tile-merge {
                      animation: merge 0.3s ease-out;
                    }
                    
                    .tile-slide {
                      transition: all 0.15s ease-out;
                    }
                  `}</style>
                  
                  <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {gameBoard.map((row, i) =>
                      row.map((cell, j) => {
                        const cellKey = `${i}-${j}`;
                        const isAnimating = animatingCells.has(cellKey);
                        const isMerging = mergingCells.has(cellKey);
                        
                        return (
                          <div
                            key={cellKey}
                            className={`
                              aspect-square rounded-lg flex items-center justify-center font-black text-lg sm:text-2xl
                              shadow-lg tile-slide
                              ${getTileColor(cell)}
                              ${cell ? 'scale-100' : 'scale-95 opacity-50'}
                              ${isAnimating ? 'tile-appear' : ''}
                              ${isMerging ? 'tile-merge' : ''}
                            `}
                            style={{
                              transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
                              transformOrigin: 'center'
                            }}
                          >
                            {cell || ''}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Instruções de Controle Mobile */}
                <div className="mt-4 text-center">
                  <p className="text-xs text-slate-500 font-medium mb-3">
                    💡 Deslize na tela ou use as setas do teclado
                  </p>
                  
                  {/* Botões direcionais para mobile */}
                  <div className="inline-grid grid-cols-3 gap-2 max-w-[200px]">
                    <div></div>
                    <button
                      onClick={() => move('up')}
                      className="bg-slate-200 hover:bg-slate-300 active:bg-slate-400 p-3 rounded-lg transition-all"
                    >
                      ⬆️
                    </button>
                    <div></div>
                    
                    <button
                      onClick={() => move('left')}
                      className="bg-slate-200 hover:bg-slate-300 active:bg-slate-400 p-3 rounded-lg transition-all"
                    >
                      ⬅️
                    </button>
                    <div></div>
                    <button
                      onClick={() => move('right')}
                      className="bg-slate-200 hover:bg-slate-300 active:bg-slate-400 p-3 rounded-lg transition-all"
                    >
                      ➡️
                    </button>
                    
                    <div></div>
                    <button
                      onClick={() => move('down')}
                      className="bg-slate-200 hover:bg-slate-300 active:bg-slate-400 p-3 rounded-lg transition-all"
                    >
                      ⬇️
                    </button>
                    <div></div>
                  </div>
                </div>

                {/* Modal de Game Over */}
                {gameOver && (
                  <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
                    <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-bounce">
                      <div className="text-center">
                        <div className="text-6xl mb-4">😢</div>
                        <h3 className="text-2xl font-black text-slate-800 mb-2">Game Over!</h3>
                        <p className="text-slate-600 mb-4">Sua pontuação final:</p>
                        <p className="text-5xl font-black bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent mb-6">
                          {gameScore}
                        </p>
                        <button
                          onClick={() => {
                            initGame();
                          }}
                          className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white py-3 rounded-xl font-black text-lg shadow-lg transition-all transform hover:scale-105"
                        >
                          🔄 Jogar Novamente
                        </button>
                        <button
                          onClick={() => {
                            setGameStarted(false);
                            setGameOver(false);
                          }}
                          className="w-full mt-3 bg-slate-200 hover:bg-slate-300 text-slate-700 py-3 rounded-xl font-bold transition-all"
                        >
                          Ver Ranking
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Modal de Vitória */}
                {gameWon && !gameOver && (
                  <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
                    <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
                      <div className="text-center">
                        <div className="text-6xl mb-4 animate-bounce">🎉</div>
                        <h3 className="text-3xl font-black text-transparent bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 bg-clip-text mb-2">
                          VOCÊ VENCEU!
                        </h3>
                        <p className="text-slate-600 mb-4">Chegou no 2048!</p>
                        <p className="text-4xl font-black text-orange-600 mb-6">{gameScore} pontos</p>
                        <button
                          onClick={() => setGameWon(false)}
                          className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white py-3 rounded-xl font-black text-lg shadow-lg transition-all transform hover:scale-105"
                        >
                          ✨ Continuar Jogando
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {showLaunchModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                <Plus className="h-5 w-5 text-indigo-600" />
                <span>{editingDelivery ? 'Editar Corrida' : 'Lançar Nova Corrida'}</span>
              </h3>
              <button 
                onClick={() => { setShowLaunchModal(false); setEditingDelivery(null); }} 
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleLaunchDelivery} className="space-y-3.5">
              
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">
                  Tipo de Corrida
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLaunchForm({ ...launchForm, deliveryType: 'standard', value: '8.00' })}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex flex-col items-center justify-center transition-all ${
                      !isSameAddress
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm ring-2 ring-indigo-200'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>Padrão</span>
                    <span className="text-[10px] font-bold mt-0.5 opacity-90">R$ 8,00</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLaunchForm({ ...launchForm, deliveryType: 'same_address', value: '4.00' })}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex flex-col items-center justify-center transition-all ${
                      isSameAddress
                        ? 'bg-purple-600 text-white border-purple-600 shadow-sm ring-2 ring-purple-200'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Mesmo Endereço</span>
                    </div>
                    <span className="text-[10px] font-bold mt-0.5 opacity-90">R$ 4,00</span>
                  </button>
                </div>
              </div>

              {isSameAddress && (
                <div className="bg-purple-50/80 border border-purple-200 p-3 rounded-xl space-y-2 animate-fadeIn">
                  <div className="flex items-center justify-between text-xs text-purple-900 font-extrabold">
                    <span className="flex items-center gap-1">
                      <Link2 className="h-3.5 w-3.5 text-purple-700" />
                      <span>Vincular ao Pedido Principal:</span>
                    </span>
                    <span className="text-[9px] uppercase tracking-wider bg-purple-200/80 text-purple-900 px-1.5 py-0.5 rounded-full font-bold">
                      Mesmo Local
                    </span>
                  </div>

                  {availableDeliveriesForLinking.length > 0 ? (
                    <div>
                      <select
                        value={launchForm.linkedOrderNumber || ''}
                        onChange={(e) => setLaunchForm({ ...launchForm, linkedOrderNumber: e.target.value })}
                        className="w-full px-3 py-2 border border-purple-300 rounded-lg text-xs bg-white font-bold text-purple-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      >
                        <option value="">Selecione o pedido do mesmo endereço...</option>
                        {availableDeliveriesForLinking.map(d => (
                          <option key={d.id} value={d.orderNumber}>
                            Pedido #{d.orderNumber} ({d.time} - R$ {Number(d.value).toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Digite o Nº do Pedido Principal (Ex: 1042)"
                        value={launchForm.linkedOrderNumber || ''}
                        onChange={(e) => setLaunchForm({ ...launchForm, linkedOrderNumber: e.target.value })}
                        className="w-full px-3 py-2 border border-purple-300 rounded-lg text-xs bg-white font-bold text-purple-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                    </div>
                  )}
                  <p className="text-[10px] text-purple-700 font-medium">
                    Esta entrega é compartilhada no mesmo prédio/rua de outro pedido já despachado.
                  </p>
                </div>
              )}

              <div className="bg-amber-50/60 border border-amber-300/80 p-3 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-amber-900 uppercase flex items-center gap-1.5">
                    <Banknote className="h-4 w-4 text-amber-600" />
                    <span>Pagamento do Pedido pelo Cliente</span>
                  </label>
                  {isPaymentOnDelivery && (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-amber-500 text-slate-950 rounded-full animate-pulse">
                      Cobrar Cliente
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLaunchForm({ ...launchForm, paymentMethod: 'already_paid', orderCollectionAmount: '', changeFor: '' })}
                    className={`p-2 rounded-xl border font-bold flex flex-col items-center justify-center transition-all ${
                      launchForm.paymentMethod === 'already_paid'
                        ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 mb-0.5 text-emerald-400" />
                    <span className="text-[10px]">Já Pago</span>
                    <span className="text-[8px] opacity-70">(Online)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLaunchForm({ ...launchForm, paymentMethod: 'money' })}
                    className={`p-2 rounded-xl border font-bold flex flex-col items-center justify-center transition-all ${
                      launchForm.paymentMethod === 'money'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Banknote className="h-4 w-4 mb-0.5" />
                    <span className="text-[10px]">Dinheiro</span>
                    <span className="text-[8px] opacity-80">(Troco)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLaunchForm({ ...launchForm, paymentMethod: 'card_debit', changeFor: '' })}
                    className={`p-2 rounded-xl border font-bold flex flex-col items-center justify-center transition-all ${
                      launchForm.paymentMethod === 'card_debit'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CreditCard className="h-4 w-4 mb-0.5" />
                    <span className="text-[10px]">Débito</span>
                    <span className="text-[8px] opacity-80">(Máquina)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLaunchForm({ ...launchForm, paymentMethod: 'card_credit', changeFor: '' })}
                    className={`p-2 rounded-xl border font-bold flex flex-col items-center justify-center transition-all ${
                      launchForm.paymentMethod === 'card_credit'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CreditCard className="h-4 w-4 mb-0.5" />
                    <span className="text-[10px]">Crédito</span>
                    <span className="text-[8px] opacity-80">(Máquina)</span>
                  </button>
                </div>

                {isPaymentOnDelivery && (
                  <div className="space-y-2 pt-2 border-t border-amber-200/60 animate-fadeIn">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-black text-amber-950 uppercase mb-1">
                          Valor a Cobrar do Cliente (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Ex: 45.90"
                          value={launchForm.orderCollectionAmount || ''}
                          onChange={(e) => setLaunchForm({ ...launchForm, orderCollectionAmount: e.target.value })}
                          className="w-full px-3 py-1.5 border border-amber-300 rounded-xl text-xs font-black text-amber-950 bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>

                      {launchForm.paymentMethod === 'money' && (
                        <div>
                          <label className="block text-[10px] font-black text-emerald-950 uppercase mb-1">
                            Troco para quanto? (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="Ex: 50.00"
                            value={launchForm.changeFor || ''}
                            onChange={(e) => setLaunchForm({ ...launchForm, changeFor: e.target.value })}
                            className="w-full px-3 py-1.5 border border-emerald-300 rounded-xl text-xs font-black text-emerald-950 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Estabelecimento Escalado
                </label>
                <select
                  required
                  value={launchForm.establishmentId}
                  onChange={(e) => setLaunchForm({ ...launchForm, establishmentId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium"
                >
                  {scheduledEstsToday.map(e => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Hash className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Nº do Pedido (Obrigatório)</span>
                  </span>
                  <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                    Máx. 4 números
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength={4}
                    inputMode="numeric"
                    pattern="[0-9]{1,4}"
                    placeholder="Ex: 1042"
                    value={launchForm.orderNumber}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setLaunchForm({ ...launchForm, orderNumber: digitsOnly });
                    }}
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-xl text-sm font-bold font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <Hash className="h-4 w-4 text-slate-400 absolute left-2.5 top-2.5" />
                </div>
              </div>

              <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase mb-1">
                      Taxa do Motoboy (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={launchForm.value}
                      onChange={(e) => setLaunchForm({ ...launchForm, value: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-bold text-emerald-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-amber-800 uppercase mb-1 flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      <span>+ Adicional (R$)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.00"
                      placeholder="0.00"
                      value={launchForm.additionalValue || ''}
                      onChange={(e) => setLaunchForm({ ...launchForm, additionalValue: e.target.value })}
                      className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm font-bold text-amber-900 bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-amber-800 uppercase mb-1 flex items-center gap-1">
                    <HelpCircle className="h-3 w-3 text-amber-600" />
                    <span>Justificativa do Adicional (Motivo)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Distância / Bairro dos Cuités, Chuva, Taxa extra..."
                    value={launchForm.additionalReason || ''}
                    onChange={(e) => setLaunchForm({ ...launchForm, additionalReason: e.target.value })}
                    className="w-full px-2 py-1 border border-amber-300/80 rounded-xl text-xs font-semibold text-amber-950 bg-amber-50/40 focus:outline-none focus:ring-1 focus:ring-amber-500 placeholder-amber-900/40"
                  />
                </div>

                <div className="pt-1.5 border-t border-slate-200 flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-bold">Total da Corrida:</span>
                  <span className="text-base font-black text-emerald-600">
                    R$ {((parseFloat(launchForm.value || '0') || 0) + (parseFloat(launchForm.additionalValue || '0') || 0)).toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Observações Gerais (Opcional)
                </label>
                <textarea
                  placeholder="Ex: Troco para 50, bloco B apto 201..."
                  value={launchForm.notes}
                  onChange={(e) => setLaunchForm({ ...launchForm, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none resize-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmittingDelivery}
                  onClick={() => { setShowLaunchModal(false); setEditingDelivery(null); }}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmittingDelivery}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold transition-all shadow-md flex items-center gap-1.5"
                >
                  {isSubmittingDelivery ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Gravando...</span>
                    </>
                  ) : (
                    <span>{editingDelivery ? 'Salvar Alterações' : 'Lançar Corrida'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeliveryNotesModal
        isOpen={!!notesDeliveryId}
        onClose={() => setNotesDeliveryId(null)}
        delivery={activeNotesDelivery}
        userRole="rider"
        userName={user?.name || 'Motoboy'}
        onSaveNotes={handleSaveNotes}
      />

      <CustomerChatModal
        isOpen={!!customerChatDeliveryId}
        onClose={() => setCustomerChatDeliveryId(null)}
        delivery={activeCustomerChatDelivery}
        onSendMessage={handleSendCustomerMessage}
        viewerRole="rider"
      />

      <ScheduleChatModal
        isOpen={!!activeScheduleChatId}
        onClose={() => setActiveScheduleChatId(null)}
        schedule={activeScheduleChat}
        userRole="rider"
        userName={user?.name || 'Motoboy'}
        onSaveChat={handleSaveScheduleChat}
      />
    </div>
  );
}