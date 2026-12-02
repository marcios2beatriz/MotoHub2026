"use client";
import React from 'react';
import { FileText, CheckCircle, AlertTriangle, X } from 'lucide-react';

interface SignedTermsViewerProps {
  isOpen: boolean;
  onClose: () => void;
  riderName: string;
  riderEmail: string;
  signature: string;
  acceptedAt: string;
  version: string;
}

export default function SignedTermsViewer({ isOpen, onClose, riderName, riderEmail, signature, acceptedAt, version }: SignedTermsViewerProps) {
  if (!isOpen) return null;
  
  const formattedDate = new Date(acceptedAt).toLocaleString('pt-BR', { 
    day: '2-digit', 
    month: 'long', 
    year: 'numeric', 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <style>{`
        @media print {
          @page { 
            margin: 1cm; 
            size: A4; 
          }
          
          /* Esconder todo o resto da página */
          body * { 
            visibility: hidden; 
          }
          
          /* Mostrar apenas o conteúdo do documento */
          .print-area, 
          .print-area * { 
            visibility: visible; 
          }
          
          /* Posicionar no topo da página */
          .print-area { 
            position: absolute; 
            left: 0; 
            top: 0; 
            width: 100%; 
            background: white;
          }
          
          /* Remover estilos de modal */
          .print-content {
            max-height: none !important;
            overflow: visible !important;
            max-width: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          
          .print-content-inner {
            overflow: visible !important;
            max-height: none !important;
          }
          
          /* Esconder header e footer */
          .modal-header, 
          .modal-footer { 
            display: none !important; 
          }
          
          /* Garantir cores na impressão */
          * { 
            -webkit-print-color-adjust: exact !important; 
            print-color-adjust: exact !important; 
          }
        }
      `}</style>
      
      <div className="print-area terms-modal-container fixed inset-0 z-[10001] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <div className="print-content terms-modal-content bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[95vh] flex flex-col overflow-hidden">
          
          <div className="modal-header bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-4 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6" />
              <div>
                <h2 className="text-lg font-bold">Termos Assinados</h2>
                <p className="text-xs text-indigo-100">Versão {version}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="print-content-inner terms-content flex-1 overflow-y-auto p-8">
            
            <div style={{background: '#EEF2FF', border: '2px solid #C7D2FE', borderRadius: '12px', padding: '20px', marginBottom: '20px'}}>
              <p style={{fontWeight: 'bold', color: '#312E81', marginBottom: '10px', fontSize: '16px'}}>
                ✓ Documento Assinado Digitalmente
              </p>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', fontSize: '14px'}}>
                <div>
                  <p style={{marginBottom: '5px'}}><strong>Nome:</strong> {riderName}</p>
                  <p><strong>Email:</strong> {riderEmail}</p>
                </div>
                <div>
                  <p style={{marginBottom: '5px'}}><strong>Data:</strong> {formattedDate}</p>
                  <p><strong>Versão:</strong> {version}</p>
                </div>
              </div>
            </div>

            <h1 style={{fontSize: '26px', fontWeight: 'bold', textAlign: 'center', borderBottom: '4px solid #4F46E5', paddingBottom: '12px', marginBottom: '10px'}}>
              TERMOS DE USO E CONTRATO DE PRESTAÇÃO DE SERVIÇOS
            </h1>
            <p style={{textAlign: 'center', fontWeight: '600', marginBottom: '30px', fontSize: '15px'}}>
              MotoHub Delivery - Sistema de Gestão de Entregas
            </p>

            <section style={{background: '#FEF2F2', border: '3px solid #DC2626', borderRadius: '10px', padding: '20px', marginBottom: '25px'}}>
              <h3 style={{fontSize: '20px', fontWeight: 'bold', color: '#7F1D1D', marginBottom: '15px'}}>
                ⚠️ RESPONSABILIDADES LEGAIS CRÍTICAS
              </h3>
              
              <div style={{background: 'white', padding: '15px', borderRadius: '8px', marginBottom: '12px'}}>
                <h4 style={{fontWeight: 'bold', marginBottom: '8px', fontSize: '15px'}}>🚗 CNH E DOCUMENTAÇÃO OBRIGATÓRIA</h4>
                <p style={{fontSize: '14px', lineHeight: '1.6'}}>
                  O entregador declara possuir <strong>CNH válida</strong> e habilitada na categoria adequada. 
                  A direção sem habilitação constitui <strong>CRIME</strong> previsto no Código de Trânsito Brasileiro.
                </p>
                <ul style={{marginLeft: '20px', marginTop: '8px', fontSize: '13px'}}>
                  <li>Multas gravíssimas e apreensão do veículo</li>
                  <li>Processo criminal por direção sem habilitação</li>
                  <li>Responsabilidade civil integral por danos</li>
                </ul>
              </div>

              <div style={{background: 'white', padding: '15px', borderRadius: '8px', marginBottom: '12px'}}>
                <h4 style={{fontWeight: 'bold', marginBottom: '8px', fontSize: '15px'}}>🚨 ACIDENTES E RESPONSABILIDADE CIVIL</h4>
                <p style={{fontSize: '14px', lineHeight: '1.6'}}>
                  O entregador é <strong>TOTAL E EXCLUSIVAMENTE RESPONSÁVEL</strong> por todos os acidentes, 
                  danos materiais e corporais durante as entregas. A plataforma NÃO assume responsabilidade.
                </p>
              </div>

              <div style={{background: 'white', padding: '15px', borderRadius: '8px'}}>
                <h4 style={{fontWeight: 'bold', marginBottom: '8px', fontSize: '15px'}}>📱 SEGURO OBRIGATÓRIO</h4>
                <p style={{fontSize: '14px', lineHeight: '1.6'}}>
                  O entregador deve possuir <strong>DPVAT em dia</strong>. Recomenda-se seguro adicional 
                  contra terceiros, colisão e roubo.
                </p>
              </div>
            </section>

            <section style={{marginBottom: '25px'}}>
              <h3 style={{fontSize: '18px', fontWeight: 'bold', borderBottom: '2px solid #E0E7FF', paddingBottom: '10px', marginBottom: '12px'}}>
                1. NATUREZA JURÍDICA - AUSÊNCIA DE VÍNCULO EMPREGATÍCIO
              </h3>
              <p style={{fontSize: '14px', lineHeight: '1.7', marginBottom: '10px'}}>
                Relação de <strong>prestação de serviços autônomos</strong>, sem vínculo empregatício 
                com a plataforma ou estabelecimentos parceiros.
              </p>
              <ul style={{marginLeft: '20px', fontSize: '14px', lineHeight: '1.7'}}>
                <li>Liberdade para aceitar ou recusar entregas</li>
                <li>Escolha própria de horários e dias</li>
                <li>Ausência de subordinação hierárquica</li>
                <li>Gestão própria de custos operacionais</li>
              </ul>
            </section>

            <section style={{marginBottom: '25px'}}>
              <h3 style={{fontSize: '18px', fontWeight: 'bold', borderBottom: '2px solid #E0E7FF', paddingBottom: '10px', marginBottom: '12px'}}>
                2. REMUNERAÇÃO EXCLUSIVA POR CORRIDA CONCLUÍDA
              </h3>
              <p style={{fontSize: '14px', lineHeight: '1.7'}}>
                Remuneração <strong>exclusivamente por entrega concluída</strong>. Não há salário fixo, 
                férias, 13º salário, FGTS ou demais direitos trabalhistas.
              </p>
            </section>

            <section style={{marginBottom: '25px'}}>
              <h3 style={{fontSize: '18px', fontWeight: 'bold', borderBottom: '2px solid #E0E7FF', paddingBottom: '10px', marginBottom: '12px'}}>
                3. PROTEÇÃO DE DADOS PESSOAIS (LGPD)
              </h3>
              <p style={{fontSize: '14px', lineHeight: '1.7'}}>
                Tratamento de dados conforme <strong>Lei nº 13.709/2018</strong>. Dados coletados para 
                gestão de entregas, cálculo de remuneração e rastreamento de segurança.
              </p>
            </section>

            <div className="signature-container" style={{border: '4px solid #4F46E5', borderRadius: '12px', padding: '30px', background: '#EEF2FF', marginTop: '40px'}}>
              <h3 style={{fontSize: '20px', fontWeight: 'bold', textAlign: 'center', marginBottom: '25px', color: '#312E81'}}>
                ✍️ ASSINATURA DIGITAL DO ENTREGADOR
              </h3>
              
              <div style={{
                background: 'white',
                border: '2px solid #A5B4FC',
                borderRadius: '10px',
                padding: '30px',
                minHeight: '180px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px'
              }}>
                {signature && (
                  <img 
                    src={signature}
                    alt="Assinatura Digital"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '140px',
                      width: 'auto',
                      height: 'auto',
                      display: 'block'
                    }}
                  />
                )}
              </div>
              
              <div style={{textAlign: 'center'}}>
                <p style={{fontWeight: 'bold', fontSize: '17px', marginBottom: '5px', color: '#312E81'}}>{riderName}</p>
                <p style={{fontSize: '14px', color: '#4338CA', marginBottom: '5px'}}>{riderEmail}</p>
                <p style={{fontSize: '14px', color: '#6366F1', fontWeight: '600', marginTop: '10px'}}>
                  Assinado digitalmente em {formattedDate}
                </p>
                <p style={{fontSize: '12px', color: '#818CF8', marginTop: '12px'}}>
                  Documento com validade jurídica conforme MP 2.200-2/2001
                </p>
              </div>
            </div>

            <p style={{
              textAlign: 'center',
              fontSize: '12px',
              color: '#64748B',
              marginTop: '35px',
              paddingTop: '20px',
              borderTop: '2px solid #E2E8F0'
            }}>
              Documento gerado eletronicamente • Versão {version} • {formattedDate} • MotoHub Delivery © 2024
            </p>
          </div>

          <div className="modal-footer border-t-2 border-slate-200 p-4 flex justify-end gap-3">
            <button 
              onClick={handlePrint}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold flex items-center gap-2"
            >
              <FileText className="h-4 w-4" />
              Imprimir PDF
            </button>
            <button 
              onClick={onClose}
              className="px-4 py-2 bg-slate-300 hover:bg-slate-400 text-slate-700 rounded-lg font-bold"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
