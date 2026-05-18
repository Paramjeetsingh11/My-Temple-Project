import React, { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { authService } from '../api/services';
import { COLORS } from '../utils/theme';
import { isDevoteeRole, redirectAfterAuth } from '../utils/authRouting';

const ProtectedRoute = ({ navigation, children, requireDevotee = false }) => {
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let mounted = true;

    const verifySession = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          navigation.replace('Login');
          return;
        }

        apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
        const user = await authService.getMe();

        if (requireDevotee && !isDevoteeRole(user?.role)) {
          redirectAfterAuth(navigation, user);
          return;
        }

        if (mounted) {
          setAllowed(true);
        }
      } catch (_err) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        navigation.replace('Login');
      } finally {
        if (mounted) setChecking(false);
      }
    };

    verifySession();
    return () => {
      mounted = false;
    };
  }, [navigation, requireDevotee]);

  if (checking || !allowed) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
        <Text style={{ color: COLORS.gray, fontWeight: '700', marginTop: 16 }}>Checking session...</Text>
      </SafeAreaView>
    );
  }

  return children;
};

export default ProtectedRoute;
