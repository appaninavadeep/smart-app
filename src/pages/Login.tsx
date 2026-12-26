import React from 'react';
import { AuthExperience, AuthGoogleIcon } from '@/components/auth/AuthExperience';

export const GoogleIcon = AuthGoogleIcon;

export const Login: React.FC = () => <AuthExperience initialMode="login" />;
