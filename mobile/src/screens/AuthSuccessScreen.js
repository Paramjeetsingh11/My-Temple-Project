import React, { useEffect } from 'react';
import { Text, ActivityIndicator, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { COLORS } from '../utils/theme';

const AuthSuccessScreen = ({ route, navigation }) => {
  useEffect(() => {
    const handleAuth = async () => {
      try {
        const { token, user } = route.params || {};

        if (token) {
          await AsyncStorage.setItem('token', token);
          if (user) {
            const userValue = typeof user === 'string' ? decodeURIComponent(user) : JSON.stringify(user);
            await AsyncStorage.setItem('user', userValue);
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
  }, [route.params, navigation]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={{ marginTop: 20, color: COLORS.dark, fontWeight: 'bold' }}>Authenticating...</Text>
    </SafeAreaView>
  );
};

export default AuthSuccessScreen;
