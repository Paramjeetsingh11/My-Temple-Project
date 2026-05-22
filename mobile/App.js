import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import RootNavigator from './src/navigation/RootNavigator';
import { AuthProvider } from './src/context/AuthContext';
import { StatusBar } from 'expo-status-bar';
import * as ExpoLinking from 'expo-linking';
import './src/styles/tailwind-web.css';

const linking = {
  prefixes: [ExpoLinking.createURL('/'), 'tirthakshetra://'],
  config: {
    screens: {
      Landing: '',
      About: 'about',
      Contact: 'contact',
      BecomeTrustee: 'become-trustee',
      Splash: 'splash',
      Login: 'login',
      Register: 'register',
      VerifyOtp: 'verify-otp',
      AuthSuccess: 'auth/success',
      ForgotPassword: 'forgot-password',
      ResetPassword: 'reset-password',
      MainTabs: {
        path: 'app',
        screens: {
          Home: 'home',
          Explore: 'explore',
          Bookings: 'bookings',
          Profile: 'profile',
        },
      },
      Donation: 'donations',
      TempleDetail: 'temples/:id',
      Map: 'map',
      TrusteeDashboard: 'trustee/dashboard',
      OperatorDashboard: 'operator/dashboard',
      SuperAdminDashboard: 'super-admin/dashboard',
    },
  },
};

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer linking={linking}>
          <AuthProvider>
            <StatusBar style="auto" />
            <RootNavigator />
          </AuthProvider>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
