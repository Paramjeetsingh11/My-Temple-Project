import React, { useEffect } from 'react';
import { Text, ActivityIndicator, SafeAreaView } from 'react-native';
import { COLORS } from '../utils/theme';
import { redirectAfterAuth } from '../utils/authRouting';
import { useAuth } from '../context/AuthContext';

const AuthSuccessScreen = ({ route, navigation }) => {
  const { persistSession } = useAuth();

  useEffect(() => {
    const parseAuthUser = (value) => {
      if (!value) return null;
      if (typeof value !== 'string') return value;

      try {
        return JSON.parse(decodeURIComponent(value));
      } catch (_decodeErr) {
        try {
          return JSON.parse(value);
        } catch (_parseErr) {
          return null;
        }
      }
    };

    const handleAuth = async () => {
      try {
        const { token, user } = route.params || {};

        if (token) {
          const parsedUser = parseAuthUser(user);
          await persistSession(token, parsedUser);

          redirectAfterAuth(navigation, parsedUser);
        } else {
          navigation.replace('Login', { error: 'auth_failed' });
        }
      } catch (err) {
        console.error('Auth Success Handling Error:', err);
        navigation.replace('Login', { error: 'internal_error' });
      }
    };

    handleAuth();
  }, [route.params, navigation, persistSession]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={{ marginTop: 20, color: COLORS.dark, fontWeight: 'bold' }}>Authenticating...</Text>
    </SafeAreaView>
  );
};

export default AuthSuccessScreen;
