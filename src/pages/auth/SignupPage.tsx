import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Mail, Gift } from 'lucide-react';
import { useUiStore } from '@/stores/useUiStore';
import { authService } from '@/services/auth/authService';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { AuthForm } from '@/components/auth/AuthForm';
import { AuthInput } from '@/components/auth/AuthInput';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { LoadingSpinner } from '@/components/ui/Loading';
import { DevConnectionPanel } from '@/components/ui/DevConnectionPanel';
import { logger } from '@/utils/logger';
import {
  validateUsername,
  validateEmail,
  validatePassword,
  validateConfirmPassword,
  normalizeUsername,
} from '@/utils/validators';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const showToast = useUiStore((state) => state.showToast);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Auto-normalize username: lowercase, trim
    const normalized = normalizeUsername(value);
    setUsername(normalized);
    
    // Clear error inline if valid
    const check = validateUsername(normalized);
    if (check.isValid) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.username;
        return next;
      });
    }
  };

  const validateAllFields = () => {
    const tempErrors: Record<string, string> = {};

    const usernameCheck = validateUsername(username);
    if (!usernameCheck.isValid) {
      tempErrors.username = usernameCheck.message || 'Invalid username';
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      tempErrors.email = emailCheck.message || 'Invalid email';
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.isValid) {
      tempErrors.password = passwordCheck.message || 'Invalid password';
    }

    const confirmCheck = validateConfirmPassword(password, confirmPassword);
    if (!confirmCheck.isValid) {
      tempErrors.confirmPassword = confirmCheck.message || 'Passwords do not match';
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleSignup = async () => {
    const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                  (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

    if (!username.trim() || !email.trim() || !password || !confirmPassword) {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Signup failed: missing required fields');
      }
      showToast('Please complete all required fields', 'error');
      validateAllFields();
      return;
    }

    if (!validateAllFields()) {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Signup failed: inline validation checks failed');
      }
      return;
    }

    setIsSubmitting(true);
    logger.info('AUTH', `Initiating signup request for ${username} (${email})`);
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Signup request started', { username, email });
    }

    try {
      const response = await authService.signUp(
        username,
        email,
        password,
        referralCode
      );

      if (!response.success) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Signup failed:', response.error);
        }
        logger.warn('AUTH', 'Signup registration failed:', response.error?.message);
        
        let displayError = response.error?.message || 'Registration failed.';
        
        // Also set inline errors where appropriate
        if (displayError.toLowerCase().includes('username')) {
          setErrors((prev) => ({ ...prev, username: displayError }));
        } else if (displayError.toLowerCase().includes('email')) {
          setErrors((prev) => ({ ...prev, email: displayError }));
        }
        
        showToast(displayError, 'error');
        setIsSubmitting(false);
        return;
      }

      // Check if email confirmation is required (session is null)
      if (response.data && response.data.session === null) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Signup succeeded, email confirmation required (session is null)', response.data);
        }
        logger.info('AUTH', 'Signup succeeded but confirmation is required. Redirecting to login.');
        showToast('Registration successful! Please check your email to confirm your account.', 'success');
        navigate('/login', { replace: true });
        setIsSubmitting(false);
        return;
      }

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Signup succeeded with active session', response.data);
      }
      logger.info('AUTH', 'Signup succeeded. Redirecting to dashboard.');
      showToast('Welcome to A10 League! Club profile created.', 'success');
      navigate('/', { replace: true });
    } catch (err: any) {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Signup exception occurred:', err);
      }
      logger.error('AUTH', 'Unhandled exception during signup flow:', err);
      showToast('An unexpected error occurred. Please try again.', 'error');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full min-h-dvh bg-[#020617] flex items-center justify-center p-4 page-fade-in relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#064e3b_0%,#022c22_60%,#020617_100%)] opacity-70 pointer-events-none" />

      <div className="w-full max-w-[360px] z-10 flex flex-col gap-6">
        <AuthCard>
          <AuthHeader
            title="Create Club"
            subtitle="Register your username and details to unlock 500 starter card credits."
          />

          <AuthForm onSubmit={handleSignup}>
            <AuthInput
              id="signup-username"
              label="Manager Username"
              placeholder="e.g., manager10"
              value={username}
              onChange={handleUsernameChange}
              error={errors.username}
              Icon={User}
              autoComplete="username"
              disabled={isSubmitting}
            />

            <AuthInput
              id="signup-email"
              label="Email Address"
              placeholder="manager@a10.com"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              Icon={Mail}
              autoComplete="email"
              disabled={isSubmitting}
            />

            <PasswordInput
              id="signup-password"
              label="Choose Password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="new-password"
              disabled={isSubmitting}
            />

            <PasswordInput
              id="signup-confirm"
              label="Confirm Password"
              placeholder="Repeat your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              autoComplete="new-password"
              disabled={isSubmitting}
            />

            <AuthInput
              id="signup-referral"
              label="Invite Code (Optional)"
              placeholder="e.g., A10-XXXXXX"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              error={errors.referralCode}
              Icon={Gift}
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
                  <span>Creating Club...</span>
                </>
              ) : (
                <span>Register & Initialize</span>
              )}
            </button>
          </AuthForm>

          <div className="flex flex-col items-center justify-center pt-1 border-t border-slate-900/60">
            <span className="text-[10px] text-slate-500 font-medium">
              Already have an active club?
            </span>
            <Link
              to="/login"
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors mt-1 focus-visible:ring-1 focus-visible:ring-emerald-400 rounded px-1.5 py-0.5 outline-none"
            >
              Sign In to Profile
            </Link>
          </div>
        </AuthCard>

        {/* Backend Dev Console diagnostic panel */}
        <DevConnectionPanel />
      </div>
    </div>
  );
};

export default SignupPage;
