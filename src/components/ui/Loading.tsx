import React from 'react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const LoadingSpinner: React.FC<SpinnerProps> = ({ size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div
      className={`rounded-full border-emerald-500 border-t-transparent animate-spin ${sizeClasses[size]} ${className}`}
      role="status"
      aria-label="loading"
    />
  );
};

interface SkeletonProps {
  variant?: 'text' | 'rect' | 'circle';
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ variant = 'rect', className = '' }) => {
  const variantClasses = {
    text: 'h-4 w-3/4 rounded',
    rect: 'rounded-2xl',
    circle: 'rounded-full',
  };

  return (
    <div
      className={`bg-slate-900 animate-pulse-slow ${variantClasses[variant]} ${className}`}
    />
  );
};

interface WrapperProps {
  isLoading: boolean;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const LoadingWrapper: React.FC<WrapperProps> = ({ isLoading, children, fallback }) => {
  if (isLoading) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <div className="flex-1 min-h-[150px] flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return <>{children}</>;
};
