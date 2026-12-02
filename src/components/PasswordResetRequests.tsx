import React, { useState, useEffect } from 'react';
import { supabase, db } from '../utils/db';
import { KeyRound, CheckCircle, XCircle, Clock, AlertCircle, Copy, Check } from 'lucide-react';

interface PasswordResetRequest {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_role: string;
  status: string;
  requested_at: string;
  processed_at?: string;
  processed_by?: string;
  notes?: string;
}

export default function PasswordResetRequests() {
  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('password_reset_requests')
        .select('*')
        .order('requested_at', { ascending: false });

      if (error) throw error;
      setRequests(data || []);
    } catch (error) {
      console.error('Erro ao carregar solicitações:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const generateTempPassword = (): string => {
    // Gera senha temporária: Temp + 4 dígitos + caractere especial
    const digits = Math.floor(1000 + Math.random() * 9000);
    const specials = ['!', '@', '#', '$', '%'];
    const special = specials[Math.floor(Math.random() * specials.length)];
    return `Temp${digits}${special}`;
  };

  const handleApprove = async (request: PasswordResetRequest) => {
    if (!confirm(`Resetar senha de ${request.user_name}?\n\nUma senha temporária será gerada e o usuário deverá trocá-la no próximo login.`)) {
      return;
    }

    setProcessing(request.id);

    try {
      const tempPassword = generateTempPassword();
      const adminUser = db.getCurrentUser();

      // Buscar usuário
      const users = db.getUsers();
      const user = users.find(u => u.id === request.user_id);

      if (!user) {
        alert('Usuário não encontrado!');
        setProcessing(null);
        return;
      }

      // Atualizar senha e marcar para reset obrigatório
      const updatedUser = {
        ...user,
        passwordHash: tempPassword,
        mustResetPassword: true
      };
      
      const allUsers = db.getUsers();
      const updated = allUsers.map(u => u.id === request.user_id ? updatedUser : u);
      await db.setUsers(updated);

      // Marcar solicitação como aprovada
      await supabase
        .from('password_reset_requests')
        .update({
          status: 'approved',
          processed_at: new Date().toISOString(),
          processed_by: adminUser?.id,
          notes: `Senha temporária: ${tempPassword}`
        })
        .eq('id', request.id);

      // Mostrar senha temporária
      alert(
        `✅ Senha resetada com sucesso!\n\n` +
        `Usuário: ${request.user_name}\n` +
        `Email: ${request.user_email}\n\n` +
        `🔑 SENHA TEMPORÁRIA:\n${tempPassword}\n\n` +
        `⚠️ IMPORTANTE:\n` +
        `- Envie esta senha para o usuário\n` +
        `- No próximo login, ele será forçado a criar uma nova senha\n` +
        `- A senha deve ter: 8+ caracteres, 1 maiúscula, 1 número, 1 especial`
      );

      // Copiar senha para clipboard
      navigator.clipboard.writeText(tempPassword);
      alert('✅ Senha copiada para a área de transferência!');

      loadRequests();
    } catch (error) {
      console.error('Erro ao resetar senha:', error);
      alert('Erro ao resetar senha. Tente novamente.');
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (request: PasswordResetRequest) => {
    const reason = prompt('Motivo da rejeição (opcional):');
    if (reason === null) return; // Cancelou

    setProcessing(request.id);

    try {
      const adminUser = db.getCurrentUser();

      await supabase
        .from('password_reset_requests')
        .update({
          status: 'rejected',
          processed_at: new Date().toISOString(),
          processed_by: adminUser?.id,
          notes: reason || 'Rejeitado pelo administrador'
        })
        .eq('id', request.id);

      loadRequests();
    } catch (error) {
      console.error('Erro ao rejeitar solicitação:', error);
      alert('Erro ao rejeitar solicitação. Tente novamente.');
    } finally {
      setProcessing(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const processedRequests = requests.filter(r => r.status !== 'pending');

  if (loading) {
    return (
      <div className="bg-white p-12 rounded-xl shadow-sm border border-slate-200 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
        <p className="text-slate-600 mt-4">Carregando solicitações...</p>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <KeyRound className="h-6 w-6 text-indigo-600" />
            Solicitações de Redefinição de Senha
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gerencie as solicitações de reset de senha dos usuários
          </p>
        </div>
      </div>

      {/* Estatísticas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <Clock className="h-8 w-8 text-amber-600" />
            <div>
              <p className="text-2xl font-black text-amber-900">{pendingRequests.length}</p>
              <p className="text-xs text-amber-700 font-bold">Pendentes</p>
            </div>
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-8 w-8 text-green-600" />
            <div>
              <p className="text-2xl font-black text-green-900">
                {requests.filter(r => r.status === 'approved').length}
              </p>
              <p className="text-xs text-green-700 font-bold">Aprovadas</p>
            </div>
          </div>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <XCircle className="h-8 w-8 text-red-600" />
            <div>
              <p className="text-2xl font-black text-red-900">
                {requests.filter(r => r.status === 'rejected').length}
              </p>
              <p className="text-xs text-red-700 font-bold">Rejeitadas</p>
            </div>
          </div>
        </div>
      </div>

      {/* Solicitações Pendentes */}
      {pendingRequests.length > 0 && (
        <div>
          <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-600" />
            Pendentes de Aprovação
          </h3>
          
          <div className="space-y-3">
            {pendingRequests.map(request => (
              <div 
                key={request.id} 
                className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 hover:border-amber-300 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-bold text-slate-900">{request.user_name}</h4>
                      <span className="text-xs bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                        {request.user_role === 'rider' ? 'Motoboy' : 'Estabelecimento'}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-3 text-sm text-slate-600">
                      <span className="flex items-center gap-1">
                        📧 {request.user_email}
                      </span>
                      <button
                        onClick={() => copyToClipboard(request.user_email, request.id)}
                        className="text-indigo-600 hover:text-indigo-700"
                        title="Copiar email"
                      >
                        {copiedId === request.id ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    
                    <p className="text-xs text-slate-500 mt-1">
                      🕐 Solicitado em: {new Date(request.requested_at).toLocaleString('pt-BR')}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApprove(request)}
                      disabled={processing === request.id}
                      className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {processing === request.id ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Processando...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4" />
                          Aprovar
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => handleReject(request)}
                      disabled={processing === request.id}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      <XCircle className="h-4 w-4" />
                      Rejeitar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {pendingRequests.length === 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center">
          <Clock className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">Nenhuma solicitação pendente</p>
          <p className="text-xs text-slate-500 mt-1">
            As novas solicitações aparecerão aqui
          </p>
        </div>
      )}

      {/* Histórico */}
      {processedRequests.length > 0 && (
        <div>
          <h3 className="text-lg font-bold text-slate-800 mb-3">Histórico</h3>
          
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3 font-bold text-slate-700">Usuário</th>
                  <th className="p-3 font-bold text-slate-700">Email</th>
                  <th className="p-3 font-bold text-slate-700">Status</th>
                  <th className="p-3 font-bold text-slate-700">Processado em</th>
                  <th className="p-3 font-bold text-slate-700">Obs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {processedRequests.map(request => (
                  <tr key={request.id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-800">{request.user_name}</td>
                    <td className="p-3 text-slate-600">{request.user_email}</td>
                    <td className="p-3">
                      {request.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-[10px] font-bold">
                          <CheckCircle className="h-3 w-3" />
                          Aprovada
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 rounded-full text-[10px] font-bold">
                          <XCircle className="h-3 w-3" />
                          Rejeitada
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-600">
                      {request.processed_at && new Date(request.processed_at).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="p-3 text-slate-600 max-w-xs truncate" title={request.notes}>
                      {request.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
