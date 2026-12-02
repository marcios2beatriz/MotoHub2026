import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageCircle } from 'lucide-react';

export default function ForgotPassword() {
  const navigate = useNavigate();

  const handleWhatsAppRedirect = () => {
    const phoneNumber = '5583988623431';
    const message = encodeURIComponent('Olá, sou motoboy MotoHub e preciso redefinir minha senha');
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;
    window.open(whatsappUrl, '_blank');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900 px-4 py-12">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-200">
          
          {/* Botão Voltar */}
          <button 
            onClick={() => navigate('/login')}
            className="flex items-center space-x-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar ao Login</span>
          </button>

          {/* Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
              <MessageCircle className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mb-2">
              Esqueceu sua senha?
            </h1>
            <p className="text-sm text-slate-600 text-center">
              Entre em contato via WhatsApp para redefinir sua senha
            </p>
          </div>

          {/* Instruções */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-bold text-indigo-900 mb-2">Como funciona:</h3>
            <ol className="text-sm text-indigo-800 space-y-1 list-decimal list-inside">
              <li>Clique no botão abaixo</li>
              <li>Você será direcionado para o WhatsApp</li>
              <li>Envie a mensagem para o administrador</li>
              <li>Aguarde a resposta com sua nova senha temporária</li>
            </ol>
          </div>

          {/* Botão WhatsApp */}
          <button
            onClick={handleWhatsAppRedirect}
            className="w-full py-4 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold rounded-xl hover:from-green-600 hover:to-green-700 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-5 h-5" />
            Abrir WhatsApp
          </button>

          {/* Info adicional */}
          <p className="text-xs text-slate-500 text-center mt-4">
            Nosso horário de atendimento: Segunda a Sexta, 8h às 18h
          </p>
        </div>
      </div>
    </div>
  );
}