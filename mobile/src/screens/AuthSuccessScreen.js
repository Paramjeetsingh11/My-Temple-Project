import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { COLORS } from '../utils/theme';

const AuthSuccessScreen = ({ route, navigation }) => {
  useEffect(() => {
    const handleAuth = async () => {
      try {
        // In Expo Router or React Navigation, params might be passed differently
        // If redirect from backend to http://localhost:8081/auth/success?token=...
        // The params should be in route.params
        const { token, user } = route.params || {};

        if (token) {
          await AsyncStorage.setItem('token', token);
          if (user) {
            await AsyncStorage.setItem('user', user);
          }
          apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          
          navigation.replace('MainTabs');
        } else {
          navigation.replace('Login', { error: 'auth_failed' });
        }
      } catch (err) {
        console.error('Auth Success Handling Error:', err);
        navigation.replace('Login', { error: 'internal_error' });
      }
    };

    handleAuth();
  }, [route.params]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={{ marginTop: 20, color: COLORS.dark, fontWeight: 'bold' }}>Authenticating...</Text>
    </SafeAreaView>
  );
};

export default AuthSuccessScreen;
