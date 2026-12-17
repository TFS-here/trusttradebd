import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function IndexRedirect() {
  const { user } = useAuth();

  if (user?.role === 'seller') {
    return <Redirect href="/(seller)" />;
  }

  return <Redirect href="/(buyer)" />;
}
