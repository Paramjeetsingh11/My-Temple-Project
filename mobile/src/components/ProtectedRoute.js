import React, { useEffect } from 'react';
import { ActivityIndicator, SafeAreaView, Text } from 'react-native';
import { COLORS } from '../utils/theme';
import { isDevoteeRole, redirectAfterAuth } from '../utils/authRouting';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ navigation, children, requireDevotee = false }) => {
  const auth = useAuth();

  useEffect(() => {
    if (auth.hydrating) return;

    if (!auth.token || !auth.user) {
      navigation.replace('Login');
      return;
    }

    if (requireDevotee && !isDevoteeRole(auth.user.role)) {
      redirectAfterAuth(navigation, auth.user);
    }
  }, [auth.hydrating, auth.token, auth.user, navigation, requireDevotee]);

  if (auth.hydrating || !auth.token || !auth.user || (requireDevotee && !isDevoteeRole(auth.user.role))) {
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
