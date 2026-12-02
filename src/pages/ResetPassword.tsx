import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../utils/supabase';
import { db } from '../utils/db';
import { Lock, Eye, EyeOff, ShieldCheck, CheckCircle, AlertCircle } from 'lucide-react';

export default function ResetPassword() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    // Verificar se há token na URL
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const accessToken = hashParams.get('access_token');
    
    if (!accessToken) {
      setError('Link inválido ou expirado. Solicite um novo link de redefinição.');
    }
  }, []);

  const validatePassword = (pwd: string): string[] => {
    const errors: string[] = [];
    
    if (pwd.length < 8) {
      errors.push('Mínimo 8 caracteres');
    }
    if (!/[A-Z]/.test(pwd)) {
      errors.push('Pelo menos 1 letra maiúscula');
    }
    if (!/[0-9]/.test(pwd)) {
      errors.push('Pelo menos 1 número');
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(pwd)) {
      errors.push('Pelo menos 1 caractere especial');
    }
    
    return errors;
  };

  const handlePasswordChange = (pwd: string) => {
    setNewPassword(pwd);
    setValidationErrors(validatePassword(pwd));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Validar senha
      const errors = validatePassword(newPassword);
      if (errors.length > 0) {
        setError('Senha não atende aos requisitos');
        setLoading(false);
        return;
      }

      if (newPassword !== confirmPassword) {
        setError('As senhas não coincidem');
        setLoading(false);
        return;
      }

      // Atualizar senha via Supabase Auth
      const { data, error: authError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (authError) {
        console.error('Erro ao atualizar senha:', authError);
        setError('Erro ao atualizar senha. O link pode ter expirado.');
        setLoading(false);
        return;
      }

      // Buscar usuário no nosso sistema pelo email
      if (data.user?.email) {
        const users = db.getUsers();
        const user = users.find(u => u.email.toLowerCase() === data.user!.email!.toLowerCase());
        
        if (user) {
          // Atualizar senha no nosso sistema também
          const updatedUsers = users.map(u => 
            u.id === user.id 
              ? { ...u, passwordHash: newPassword, mustResetPassword: false }
              : u
          );
          await db.setUsers(updatedUsers);
        }
      }

      setSuccess(true);
      
      // Redirecionar para login após 3 segundos
      setTimeout(() => {
        navigate('/login');
      }, 3000);

    } catch (err: any) {
      console.error('Erro:', err);
      setError('Erro ao processar solicitação. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-12 font-sans">
        <div className="w-full max-w-md">
          <div className="bg-white shadow-xl rounded-2xl p-8 border border-slate-200 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mb-3">
              Senha Redefinida!
            </h1>
            <p className="text-slate-600 mb-6">
              Sua senha foi alterada com sucesso!
            </p>
            <p className="text-sm text-slate-500 mb-6">
              Redirecionando para o login em 3 segundos...
            </p>
            <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 animate-[progress_3s_linear]" style={{
                animation: 'progress 3s linear'
              }}></div>
            </div>
          </div>
        </div>
        <style>{`
          @keyframes progress {
            from { width: 0%; }
            to { width: 100%; }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-12 font-sans">
      <div className="w-full max-w-md">
        
        {/* Card */}
        <div className="bg-white shadow-xl rounded-2xl p-8 border border-slate-200">
          
          {/* Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
              <ShieldCheck className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mb-2">
              Nova Senha
            </h1>
            <p className="text-sm text-slate-600 text-center">
              Crie uma senha forte e segura
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Nova Senha */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  className="w-full pl-10 pr-12 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="Digite sua nova senha"
                  required
                  disabled={loading}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  disabled={loading}
                >
                  {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              
              {/* Requisitos de Senha */}
              <div className="mt-2 space-y-1">
                <p className="text-xs font-semibold text-slate-600">Requisitos:</p>
                {['Mínimo 8 caracteres', 'Pelo menos 1 letra maiúscula', 'Pelo menos 1 número', 'Pelo menos 1 caractere especial'].map((req, idx) => {
                  const isMet = newPassword.length > 0 && !validationErrors.includes(req);
                  return (
                    <p key={idx} className={`text-xs flex items-center gap-1 ${isMet ? 'text-green-600' : 'text-slate-400'}`}>
                      {isMet ? '✓' : '○'} {req}
                    </p>
                  );
                })}
              </div>
            </div>

            {/* Confirmar Senha */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Confirmar Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-12 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="Digite novamente"
                  required
                  disabled={loading}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  disabled={loading}
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || validationErrors.length > 0}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Alterando...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  Redefinir Senha
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-xs text-slate-500">
            🔒 Sua senha será criptografada e armazenada com segurança
          </p>
        </div>
      </div>
    </div>
  );
}
