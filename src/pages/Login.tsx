import React from 'react';
import { useLocation } from 'react-router-dom';
import { AuthExperience, AuthGoogleIcon } from '@/components/auth/AuthExperience';

export const GoogleIcon = AuthGoogleIcon;

export const Login: React.FC = () => {
  const { pathname } = useLocation();
  return <AuthExperience initialMode={pathname === '/register' ? 'signup' : 'login'} />;
};
