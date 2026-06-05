import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Mail, User } from 'lucide-react';
import { useUiStore } from '@/stores/useUiStore';
import { authService } from '@/services/auth/authService';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { AuthForm } from '@/components/auth/AuthForm';
import { AuthInput } from '@/components/auth/AuthInput';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { LoadingSpinner } from '@/components/ui/Loading';
import { logger } from '@/utils/logger';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showToast = useUiStore((state) => state.showToast);
  
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Security: sanitize redirect parameter to prevent open-redirect attacks.
  // Only allow relative paths starting with a single `/` (not `//` or `http`).
  const rawRedirect = searchParams.get('redirect') || '/';
  const redirectPath = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/';

  const validateForm = () => {
    const tempErrors: Record<string, string> = {};
    if (!identifier.trim()) {
      tempErrors.identifier = 'Email or Username is required';
    }
    if (!password) {
      tempErrors.password = 'Password is required';
    }
    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleLogin = async () => {
    const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                  (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

    if (!identifier.trim() || !password) {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Login failed: missing required fields');
      }
      showToast('Please complete all required fields', 'error');
      validateForm();
      return;
    }

    if (!validateForm()) return;
    
    setIsSubmitting(true);
    logger.info('AUTH', `Initiating login request for ${identifier}`);
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Login request started', { identifier });
    }

    try {
      const response = await authService.login(identifier, password);
      
      if (!response.success) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Login failed:', response.error);
        }
        logger.warn('AUTH', 'Login attempt rejected:', response.error?.message);
        showToast(response.error?.message || 'Login failed. Please verify credentials.', 'error');
        setIsSubmitting(false);
        return;
      }
      
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Login succeeded', response.data);
      }
      logger.info('AUTH', 'Login succeeded. Redirecting user.');
      showToast('Welcome back, Manager!', 'success');
      navigate(redirectPath, { replace: true });
    } catch (err: any) {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Login exception occurred:', err);
      }
      logger.error('AUTH', 'Unhandled exception during login flow:', err);
      showToast('Something went wrong while signing in. Please try again.', 'error');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full min-h-dvh bg-[#020617] flex items-center justify-center p-4 page-fade-in relative">
      {/* Background soccer pitch field marking styling elements */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#064e3b_0%,#022c22_60%,#020617_100%)] opacity-70 pointer-events-none" />
      
      <div className="w-full max-w-[360px] z-10 flex flex-col gap-6">
        <AuthCard>
          <AuthHeader 
            title="Sign In" 
            subtitle="Access your social football squad inventory and card drafts dashboard." 
          />

          <AuthForm onSubmit={handleLogin}>
            <AuthInput
              id="login-identifier"
              label="Username or Email"
              placeholder="manager10 or manager@a10.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              error={errors.identifier}
              Icon={identifier.includes('@') ? Mail : User}
              autoComplete="username"
              disabled={isSubmitting}
            />

            <PasswordInput
              id="login-password"
              label="Password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="current-password"
              disabled={isSubmitting}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white text-xs shadow-lg shadow-emerald-950/40 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-emerald-400 outline-none disabled:opacity-50 disabled:pointer-events-none mt-2"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" className="border-white" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Enter Arena</span>
              )}
            </button>
          </AuthForm>

          <div className="flex flex-col items-center justify-center pt-1 border-t border-slate-900/60">
            <span className="text-[10px] text-slate-500 font-medium">
              Don't have a club yet?
            </span>
            <Link 
              to="/signup" 
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors mt-1 focus-visible:ring-1 focus-visible:ring-emerald-400 rounded px-1.5 py-0.5 outline-none"
            >
              Register New Club
            </Link>
          </div>
        </AuthCard>
      </div>
    </div>
  );
};

export default LoginPage;
