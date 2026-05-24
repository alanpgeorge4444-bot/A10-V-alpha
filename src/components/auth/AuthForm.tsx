import React, { type FormHTMLAttributes } from 'react';

interface AuthFormProps extends FormHTMLAttributes<HTMLFormElement> {
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

export const AuthForm: React.FC<AuthFormProps> = ({ onSubmit, children, className = '', ...props }) => {
  return (
    <form 
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(e);
      }}
      className={`flex flex-col gap-4.5 w-full ${className}`}
      noValidate
      {...props}
    >
      {children}
    </form>
  );
};

export default AuthForm;
