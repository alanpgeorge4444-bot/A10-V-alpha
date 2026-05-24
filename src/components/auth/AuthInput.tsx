import React, { type InputHTMLAttributes } from 'react';
import { type LucideIcon } from 'lucide-react';

interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  Icon?: LucideIcon;
}

export const AuthInput: React.FC<AuthInputProps> = ({
  label,
  error,
  Icon,
  className = '',
  id,
  ...props
}) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={id} className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 font-mono">
        {label}
      </label>
      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3.5 text-slate-500 pointer-events-none">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <input
          id={id}
          className={`w-full h-11 bg-slate-950/60 border rounded-xl text-xs font-medium text-slate-100 transition-all duration-200 outline-none
            ${Icon ? 'pl-10 pr-4' : 'px-4'}
            ${error 
              ? 'border-rose-500/80 focus:border-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.15)]' 
              : 'border-slate-800 focus:border-emerald-500/80 focus:shadow-[0_0_10px_rgba(16,185,129,0.15)]'
            }
            placeholder:text-slate-600 focus:bg-slate-950 ${className}`}
          {...props}
        />
      </div>
      {error && (
        <span className="text-[10px] font-semibold text-rose-500 tracking-wide mt-0.5" role="alert">
          {error}
        </span>
      )}
    </div>
  );
};

export default AuthInput;
