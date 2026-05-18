import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, SafeAreaView, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExternalLink } from 'lucide-react-native';
import apiClient from '../api/client';
import { authService } from '../api/services';
import { getAdminPanelUrl } from '../config';
import { COLORS } from '../utils/theme';
import { getRoleRedirectPath } from '../utils/authRouting';

const StaffDashboardBridgeScreen = ({ navigation, route }) => {
  const [dashboardUrl, setDashboardUrl] = useState('');
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const verifyAndRedirect = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          navigation.replace('Login');
          return;
        }

        apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
        const user = await authService.getMe();
        const path = getRoleRedirectPath(user?.role);
        const target = `${getAdminPanelUrl()}${path}`;
        setDashboardUrl(target);

        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.href !== target) {
          window.location.assign(target);
        }
      } catch (_err) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        navigation.replace('Login');
      } finally {
        setChecking(false);
      }
    };

    verifyAndRedirect();
  }, [navigation, route.name]);

  const openDashboard = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && dashboardUrl) {
      window.location.assign(dashboardUrl);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      {checking ? (
        <>
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text style={{ color: COLORS.gray, fontWeight: '800', marginTop: 16 }}>Checking dashboard access...</Text>
        </>
      ) : (
        <View style={{ maxWidth: 420, alignItems: 'center' }}>
          <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 26, textAlign: 'center' }}>Dashboard access verified</Text>
          <Text style={{ color: COLORS.gray, lineHeight: 23, textAlign: 'center', marginTop: 10 }}>
            Staff dashboards are preserved in the existing admin panel architecture.
          </Text>
          <Pressable onPress={openDashboard} style={{ marginTop: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primary, borderRadius: 24, minHeight: 48, paddingHorizontal: 18 }}>
              <Text style={{ color: COLORS.white, fontWeight: '900', marginRight: 8 }}>Open Dashboard</Text>
              <ExternalLink size={18} color={COLORS.white} />
            </View>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
};

export default StaffDashboardBridgeScreen;
