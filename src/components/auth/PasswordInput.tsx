import React, { type InputHTMLAttributes, useState } from 'react';
import { Eye, EyeOff, Lock, type LucideIcon } from 'lucide-react';

interface PasswordInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  Icon?: LucideIcon;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  error,
  Icon = Lock,
  className = '',
  id,
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);

  const toggleVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={id} className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 font-mono">
        {label}
      </label>
      <div className="relative flex items-center">
        <div className="absolute left-3.5 text-slate-500 pointer-events-none">
          <Icon className="w-4 h-4" />
        </div>
        <input
          id={id}
          type={showPassword ? 'text' : 'password'}
          className={`w-full h-11 bg-slate-950/60 border rounded-xl text-xs font-medium text-slate-100 pr-10 pl-10 transition-all duration-200 outline-none
            ${error 
              ? 'border-rose-500/80 focus:border-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.15)]' 
              : 'border-slate-800 focus:border-emerald-500/80 focus:shadow-[0_0_10px_rgba(16,185,129,0.15)]'
            }
            placeholder:text-slate-600 focus:bg-slate-950 ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={toggleVisibility}
          className="absolute right-3 p-1.5 text-slate-500 hover:text-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && (
        <span className="text-[10px] font-semibold text-rose-500 tracking-wide mt-0.5" role="alert">
          {error}
        </span>
      )}
    </div>
  );
};

export default PasswordInput;
