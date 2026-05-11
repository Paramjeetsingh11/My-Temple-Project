import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import RootNavigator from './src/navigation/RootNavigator';
import { StatusBar } from 'expo-status-bar';
import * as ExpoLinking from 'expo-linking';
import './src/styles/tailwind-web.css';

const linking = {
  prefixes: [ExpoLinking.createURL('/'), 'tirthakshetra://'],
  config: {
    screens: {
      Splash: '',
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
    },
  },
};

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer linking={linking}>
          <StatusBar style="auto" />
          <RootNavigator />
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
