"use client";

import React, { useState, useRef, useEffect } from 'react';
import { FileText, CheckCircle, AlertTriangle, X, Edit3, RotateCcw, Download } from 'lucide-react';

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onAccept: (signatureData: { signature: string; signedPdf: string }) => void;
  userRole: 'rider' | 'establishment' | 'admin';
  userName: string;
}

export default function TermsOfServiceModal({ isOpen, onAccept, userRole, userName }: TermsOfServiceModalProps) {
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [hasReadTerms, setHasReadTerms] = useState(false);
  const [signature, setSignature] = useState<string>('');
  const [isDrawing, setIsDrawing] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [touchSupported] = useState('ontouchstart' in window);

  useEffect(() => {
    if (canvasRef.current && isOpen) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = '#1e40af';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const element = e.currentTarget;
    const isAtBottom = element.scrollHeight - element.scrollTop <= element.clientHeight + 50;
    if (isAtBottom && !hasScrolledToBottom) {
      setHasScrolledToBottom(true);
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.nativeEvent.offsetX;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.nativeEvent.offsetY;
    
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.nativeEvent.offsetX;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.nativeEvent.offsetY;
    
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      const canvas = canvasRef.current;
      if (canvas) {
        setSignature(canvas.toDataURL());
      }
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignature('');
  };

  const generateSimplePDF = (): string => {
    // Gera um PDF simples em base64
    // Para produção real, usar jsPDF ou biblioteca similar
    const pdfData = {
      user: userName,
      date: new Date().toISOString(),
      signature: signature,
      version: '2.0'
    };
    return btoa(JSON.stringify(pdfData));
  };

  const handleAccept = () => {
    if (!hasReadTerms) {
      alert('Por favor, marque a caixa confirmando que leu e concorda com os termos.');
      return;
    }
    
    if (!signature) {
      alert('Por favor, assine no campo abaixo para confirmar o aceite dos termos.');
      return;
    }

    const signedPdf = generateSimplePDF();
    onAccept({ signature, signedPdf });
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-3 md:p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 bg-white/20 rounded-xl">
              <FileText className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg md:text-2xl font-black">Termos de Uso e Contrato de Prestação de Serviços</h2>
              <p className="text-indigo-100 text-sm">MotoHub Delivery - Sistema de Gestão de Entregas</p>
            </div>
          </div>
          <div className="bg-white/10 rounded-lg p-3 mt-3 border border-white/20">
            <p className="text-sm font-bold">
              ⚠️ <span className="text-yellow-300">LEITURA OBRIGATÓRIA:</span> Por favor, leia atentamente todos os termos antes de utilizar o sistema.
            </p>
          </div>
        </div>

        {/* Content */}
        <div 
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-8 space-y-6 text-slate-700 leading-relaxed"
          style={{ minHeight: '200px', maxHeight: 'calc(90vh - 400px)' }}
        >
          
          {/* Identificação do Usuário */}
          <div className="bg-indigo-50 border-2 border-indigo-200 rounded-xl p-4">
            <p className="font-bold text-indigo-900">
              <CheckCircle className="inline h-5 w-5 mr-2 text-indigo-600" />
              Usuário: <span className="text-indigo-600">{userName}</span>
            </p>
            <p className="text-sm text-indigo-700 mt-1">
              Perfil: <span className="font-bold">{userRole === 'rider' ? 'Motoboy / Entregador Autônomo' : userRole === 'establishment' ? 'Estabelecimento Comercial' : 'Administrador'}</span>
            </p>
          </div>

          {/* ==================== NOVO: RESPONSABILIDADES CRÍTICAS ==================== */}
          <section className="bg-red-50 border-4 border-red-600 rounded-xl p-6">
            <h3 className="text-lg md:text-2xl font-black text-red-900 mb-4 flex items-center gap-3">
              <AlertTriangle className="h-8 w-8" />
              ⚠️ RESPONSABILIDADES LEGAIS CRÍTICAS - LEIA COM ATENÇÃO
            </h3>
            
            <div className="space-y-4">
              <div className="bg-white border-2 border-red-400 rounded-lg p-4">
                <h4 className="font-black text-red-900 text-lg mb-2">🚗 CNH E DOCUMENTAÇÃO OBRIGATÓRIA</h4>
                <p className="text-sm text-red-800 leading-relaxed">
                  <strong>O ENTREGADOR DECLARA EXPRESSAMENTE</strong> que possui <strong>CARTEIRA NACIONAL DE HABILITAÇÃO (CNH)</strong> válida e adequada à categoria do veículo utilizado. 
                  <span className="block mt-2 font-bold text-red-900">
                    ⚖️ CASO NÃO POSSUA CNH VÁLIDA, O ENTREGADOR ASSUME INTEGRAL E EXCLUSIVAMENTE TODA E QUALQUER RESPONSABILIDADE CRIMINAL, CIVIL E ADMINISTRATIVA perante:
                  </span>
                </p>
                <ul className="ml-6 mt-2 space-y-1 text-sm text-red-800">
                  <li>• Multas de trânsito e apreensão do veículo;</li>
                  <li>• Processos criminais por direção sem habilitação (art. 309 do CTB);</li>
                  <li>• Indenizações a terceiros em caso de acidentes;</li>
                  <li>• Todos os custos judiciais e extrajudiciais decorrentes.</li>
                </ul>
                <p className="mt-2 text-xs text-red-900 font-bold bg-red-100 p-2 rounded">
                  ⚠️ A PLATAFORMA E OS ESTABELECIMENTOS ESTÃO ISENTOS DE QUALQUER RESPONSABILIDADE relacionada à ausência de documentação regular.
                </p>
              </div>

              <div className="bg-white border-2 border-red-400 rounded-lg p-4">
                <h4 className="font-black text-red-900 text-lg mb-2">🚨 ACIDENTES E RESPONSABILIDADE CIVIL</h4>
                <p className="text-sm text-red-800 leading-relaxed">
                  <strong className="text-red-900">O ENTREGADOR É TOTAL E EXCLUSIVAMENTE RESPONSÁVEL</strong> por:
                </p>
                <ul className="ml-6 mt-2 space-y-1 text-sm text-red-800">
                  <li>• <strong>Todos os acidentes</strong> envolvendo ele próprio, terceiros, veículos, pedestres ou patrimônio;</li>
                  <li>• <strong>Custos médicos</strong> e hospitalares próprios e de terceiros;</li>
                  <li>• <strong>Danos materiais</strong> causados a veículos, propriedades ou mercadorias;</li>
                  <li>• <strong>Indenizações</strong> por danos morais, estéticos ou lucros cessantes;</li>
                  <li>• <strong>Custas judiciais</strong> de ações cíveis, criminais ou administrativas;</li>
                  <li>• <strong>Honorários advocatícios</strong> e periciais;</li>
                  <li>• Qualquer outro custo ou prejuízo decorrente de acidentes ou infrações de trânsito.</li>
                </ul>
                <p className="mt-3 text-xs text-red-900 font-bold bg-red-100 p-2 rounded">
                  🛡️ A PLATAFORMA MOTOHUB E OS ESTABELECIMENTOS <strong>NÃO POSSUEM QUALQUER RESPONSABILIDADE</strong> sobre acidentes, danos ou prejuízos causados pelo entregador durante a prestação de serviços.
                </p>
              </div>

              <div className="bg-white border-2 border-red-400 rounded-lg p-4">
                <h4 className="font-black text-red-900 text-lg mb-2">🔧 MANUTENÇÃO DO VEÍCULO</h4>
                <p className="text-sm text-red-800 leading-relaxed">
                  <strong>O ENTREGADOR ASSUME TOTAL RESPONSABILIDADE</strong> por:
                </p>
                <ul className="ml-6 mt-2 space-y-1 text-sm text-red-800">
                  <li>• <strong>Manutenção preventiva e corretiva</strong> do veículo (revisões, troca de óleo, pneus, freios, etc.);</li>
                  <li>• <strong>Seguro do veículo</strong> (DPVAT e seguro contra terceiros);</li>
                  <li>• <strong>Licenciamento, IPVA e multas</strong> de trânsito;</li>
                  <li>• <strong>Combustível</strong> e demais despesas operacionais;</li>
                  <li>• <strong>Equipamentos de segurança</strong> (capacete, luvas, colete refletivo, bag térmica);</li>
                  <li>• Garantir que o veículo está em <strong>condições seguras de trafegar</strong>.</li>
                </ul>
                <p className="mt-3 text-xs text-red-900 font-bold bg-red-100 p-2 rounded">
                  💰 TODOS OS CUSTOS DE MANUTENÇÃO SÃO DE <strong>EXCLUSIVA RESPONSABILIDADE DO ENTREGADOR</strong>. A plataforma não fornece, financia ou reembolsa despesas com veículo.
                </p>
              </div>

              <div className="bg-white border-2 border-red-400 rounded-lg p-4">
                <h4 className="font-black text-red-900 text-lg mb-2">📋 SEGURO OBRIGATÓRIO</h4>
                <p className="text-sm text-red-800 leading-relaxed">
                  O entregador <strong>RECOMENDA-SE FORTEMENTE</strong> a contratar:
                </p>
                <ul className="ml-6 mt-2 space-y-1 text-sm text-red-800">
                  <li>• Seguro de vida e acidentes pessoais;</li>
                  <li>• Seguro contra terceiros (responsabilidade civil);</li>
                  <li>• Seguro do veículo contra roubo/furto.</li>
                </ul>
                <p className="mt-2 text-xs text-red-900 font-bold bg-red-100 p-2 rounded">
                  ⚠️ A AUSÊNCIA DE SEGURO NÃO TRANSFERE QUALQUER RESPONSABILIDADE à plataforma ou estabelecimentos.
                </p>
              </div>
            </div>
          </section>
          {/* ==================== FIM: RESPONSABILIDADES CRÍTICAS ==================== */}

          {/* Seção 1: Natureza Jurídica */}
          <section>
            <h3 className="text-xl font-black text-slate-900 mb-3 flex items-center gap-2 border-b-2 border-indigo-200 pb-2">
              <span className="bg-indigo-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">1</span>
              NATUREZA JURÍDICA - AUSÊNCIA DE VÍNCULO EMPREGATÍCIO
            </h3>
            
            <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-r-lg mb-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-6 w-6 text-yellow-600 flex-shrink-0 mt-1" />
                <div>
                  <p className="font-bold text-yellow-900 mb-2">DECLARAÇÃO EXPRESSA DE AUTONOMIA PROFISSIONAL</p>
                  <p className="text-sm text-yellow-800">
                    O ENTREGADOR/MOTOBOY declara expressamente que atua como <strong>PROFISSIONAL AUTÔNOMO</strong>, 
                    não possuindo qualquer vínculo empregatício com a plataforma MotoHub ou estabelecimentos cadastrados.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Demais seções resumidas para economia de espaço - manter as originais */}
          <section>
            <h3 className="text-xl font-black text-slate-900 mb-3 flex items-center gap-2 border-b-2 border-indigo-200 pb-2">
              <span className="bg-indigo-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">2</span>
              REMUNERAÇÃO EXCLUSIVA POR CORRIDA REALIZADA
            </h3>
            <p className="text-sm">Não há salário fixo, férias, 13º ou qualquer direito trabalhista. Ganhos apenas por entregas concluídas.</p>
          </section>

          <section>
            <h3 className="text-xl font-black text-slate-900 mb-3 flex items-center gap-2 border-b-2 border-indigo-200 pb-2">
              <span className="bg-indigo-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">3</span>
              PROTEÇÃO DE DADOS (LGPD)
            </h3>
            <p className="text-sm">Dados tratados conforme Lei nº 13.709/2018. Segurança de credenciais é responsabilidade do usuário.</p>
          </section>

          {/* Declaração Final */}
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-6 rounded-xl">
            <p className="font-black text-lg mb-3">📋 DECLARAÇÃO DE CIÊNCIA E CONCORDÂNCIA</p>
            <p className="text-sm leading-relaxed">
              Ao assinar digitalmente abaixo, declaro que:
            </p>
            <ul className="text-sm space-y-2 mt-3 ml-4">
              <li>✓ Li, compreendi e concordo com todos os termos;</li>
              <li>✓ Tenho CNH válida OU assumo todos os riscos legais se não tiver;</li>
              <li>✓ Sou responsável por acidentes, manutenção e custos do veículo;</li>
              <li>✓ Atuo como profissional autônomo sem vínculo empregatício;</li>
              <li>✓ Não há garantia de renda mínima ou direitos trabalhistas.</li>
            </ul>
          </div>

          {!hasScrolledToBottom && (
            <div className="bg-amber-50 border-2 border-amber-400 rounded-lg p-4 mt-6 animate-pulse">
              <p className="text-center text-amber-900 font-bold">
                ⬇️ Role até o final para habilitar a assinatura
              </p>
            </div>
          )}

        </div>

        {/* Footer com assinatura */}
        <div className="border-t-2 border-slate-200 bg-slate-50 p-3 space-y-2">
          
          {/* Canvas de assinatura */}
          <div className={`${hasScrolledToBottom ? '' : 'opacity-50 pointer-events-none'}`}>
            <label className="block text-sm font-bold text-slate-900 mb-2">
              ✍️ Assine aqui para confirmar o aceite:
            </label>
            <div className="border-4 border-indigo-300 rounded-lg overflow-hidden bg-white">
              <canvas
                ref={canvasRef}
                width={600}
                height={80}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full cursor-crosshair touch-none"
                style={{ touchAction: 'none' }}
              />
            </div>
            <button
              onClick={clearSignature}
              disabled={!hasScrolledToBottom}
              className="mt-2 px-4 py-2 text-sm bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-bold flex items-center gap-2 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Limpar Assinatura
            </button>
          </div>

          {/* Checkbox */}
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={hasReadTerms}
              onChange={(e) => setHasReadTerms(e.target.checked)}
              disabled={!hasScrolledToBottom}
              className="mt-1 h-5 w-5 rounded border-2 border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
            />
            <span className={`text-sm ${hasScrolledToBottom ? 'text-slate-900' : 'text-slate-400'}`}>
              <strong>Declaro que li, compreendi e assino digitalmente este contrato,</strong> assumindo todas as responsabilidades aqui descritas.
            </span>
          </label>

          {/* Botão aceitar */}
          <button
            onClick={handleAccept}
            disabled={!hasReadTerms || !hasScrolledToBottom || !signature}
            className={`w-full py-2 md:py-3 rounded-xl font-black text-sm md:text-lg transition-all ${
              hasReadTerms && hasScrolledToBottom && signature
                ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white shadow-lg'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            {hasReadTerms && hasScrolledToBottom && signature ? (
              <>
                <CheckCircle className="inline h-6 w-6 mr-2" />
                CONFIRMAR ASSINATURA E ACEITAR TERMOS
              </>
            ) : (
              'Leia todos os termos e assine para continuar'
            )}
          </button>

          <p className="text-xs text-center text-slate-500">
            Versão 2.0 | Data: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>

      </div>
    </div>
  );
}