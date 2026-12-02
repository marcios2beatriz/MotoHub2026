import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { db } from '../utils/db';
import { Lock, AlertCircle, CheckCircle, Eye, EyeOff } from 'lucide-react';

export default function ForceChangePassword() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const navigate = useNavigate();
  const location = useLocation();
  
  const userId = location.state?.userId;
  const userName = location.state?.userName;

  // Validar senha forte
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
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) {
      errors.push('Pelo menos 1 caractere especial');
    }
    
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);

    // Validações
    const validationErrors = validatePassword(newPassword);
    
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrors(['As senhas não coincidem']);
      return;
    }

    setLoading(true);

    try {
      // Buscar usuário atual
      const users = db.getUsers();
      const user = users.find(u => u.id === userId);

      if (!user) {
        setErrors(['Usuário não encontrado']);
        setLoading(false);
        return;
      }

      // Atualizar senha diretamente (sem hash por enquanto)
      const updatedUser = {
        ...user,
        passwordHash: newPassword,
        mustResetPassword: false
      };
      
      const allUsers = db.getUsers();
      const updated = allUsers.map(u => u.id === userId ? updatedUser : u);
      await db.setUsers(updated);

      alert('Senha alterada com sucesso! Faça login com sua nova senha.');
      navigate('/login');
    } catch (error) {
      console.error('Erro ao alterar senha:', error);
      setErrors(['Erro ao alterar senha. Tente novamente.']);
    } finally {
      setLoading(false);
    }
  };

  // Verificar se veio de um login válido
  if (!userId || !userName) {
    navigate('/login');
    return null;
  }

  const passwordValidation = validatePassword(newPassword);
  const isValid = passwordValidation.length === 0 && newPassword === confirmPassword && newPassword.length > 0;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-200">
          
          {/* Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
              <Lock className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mb-2">
              Alterar Senha Obrigatório
            </h1>
            <p className="text-sm text-slate-600 text-center">
              Olá, <strong>{userName}</strong>! Por segurança, você precisa criar uma nova senha.
            </p>
          </div>

          {/* Alert */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800">
                <p className="font-bold mb-1">Sua senha foi redefinida pelo administrador</p>
                <p>Crie uma nova senha forte para continuar usando o sistema.</p>
              </div>
            </div>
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
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full pl-10 pr-12 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="Digite sua nova senha"
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Confirmar Senha */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Confirmar Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="Digite novamente"
                  required
                  disabled={loading}
                />
              </div>
            </div>

            {/* Requisitos de Senha */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-bold text-slate-700 mb-2">Requisitos da senha:</p>
              <div className="space-y-1">
                {[
                  { label: 'Mínimo 8 caracteres', check: newPassword.length >= 8 },
                  { label: 'Pelo menos 1 letra maiúscula', check: /[A-Z]/.test(newPassword) },
                  { label: 'Pelo menos 1 número', check: /[0-9]/.test(newPassword) },
                  { label: 'Pelo menos 1 caractere especial', check: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword) }
                ].map((req, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs">
                    {req.check ? (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-300" />
                    )}
                    <span className={req.check ? 'text-green-700 font-medium' : 'text-slate-600'}>
                      {req.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Errors */}
            {errors.length > 0 && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl">
                {errors.map((err, idx) => (
                  <p key={idx} className="text-sm text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {err}
                  </p>
                ))}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !isValid}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Alterando...
                </>
              ) : (
                <>
                  <Lock className="w-5 h-5" />
                  Alterar Senha e Continuar
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
