import React from 'react';

interface AuthHeaderProps {
  title: string;
  subtitle: string;
}

export const AuthHeader: React.FC<AuthHeaderProps> = ({ title, subtitle }) => {
  return (
    <div className="flex flex-col items-center text-center gap-1.5 pt-2">
      <div className="w-12 h-12 rounded-2xl bg-emerald-600 flex items-center justify-center font-black text-white text-xl shadow-[0_0_20px_rgba(16,185,129,0.35)] mb-2 overflow-hidden">
        <img src="/logo.jpg" alt="A10 Logo" className="w-full h-full object-cover rounded-2xl" />
      </div>
      <h1 className="text-xl font-black text-white uppercase tracking-tight">
        {title}
      </h1>
      <p className="text-xs text-slate-400 max-w-[240px] leading-relaxed">
        {subtitle}
      </p>
    </div>
  );
};

export default AuthHeader;
