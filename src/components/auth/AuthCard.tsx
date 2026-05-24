import React from 'react';

interface AuthCardProps {
  children: React.ReactNode;
}

export const AuthCard: React.FC<AuthCardProps> = ({ children }) => {
  return (
    <div className="w-full bg-slate-950/45 border border-slate-900/90 backdrop-blur-lg shadow-2xl rounded-3xl p-6 flex flex-col gap-6 relative overflow-hidden">
      {/* Background radial gradient decoration orbs */}
      <div className="absolute -top-16 -right-16 w-32 h-32 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-32 h-32 rounded-full bg-indigo-500/5 blur-3xl pointer-events-none" />
      
      <div className="relative z-10 flex flex-col gap-5">
        {children}
      </div>
    </div>
  );
};

export default AuthCard;
