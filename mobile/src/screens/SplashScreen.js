import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { MotiView, MotiText } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { redirectAfterAuth } from '../utils/authRouting';

const SplashScreen = ({ navigation }) => {
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (token) {
          apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          const response = await apiClient.get('/auth/me');
          redirectAfterAuth(navigation, response.data);
        } else {
          navigation.replace('Landing');
        }
      } catch (_err) {
        navigation.replace('Landing');
      }
    };

    const timer = setTimeout(() => {
      checkAuth();
    }, 2600);
    return () => clearTimeout(timer);
  }, [navigation]);


  return (
    <LinearGradient
      colors={[COLORS.primary, '#D4821A', COLORS.secondary]}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      className="flex-1 items-center justify-center px-8"
    >
      <StatusBar style="light" />

      {/* Background glow */}
      <MotiView
        from={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 0.18, scale: 1.6 }}
        transition={{ type: 'timing', duration: 1800 }}
        style={{
          position: 'absolute',
          width: 360,
          height: 360,
          borderRadius: 180,
          backgroundColor: '#fff',
        }}
      />

      {/* Logo tile */}
      <MotiView
        from={{ opacity: 0, scale: 0.6, rotate: '-8deg' }}
        animate={{ opacity: 1, scale: 1, rotate: '0deg' }}
        transition={{ type: 'spring', damping: 16, stiffness: 130 }}
        className="w-36 h-36 bg-white/95 items-center justify-center rounded-[36px] mb-8"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 24 },
          shadowOpacity: 0.22,
          shadowRadius: 32,
          elevation: 14,
        }}
      >
        {/* Inner gradient logo */}
        <LinearGradient
          colors={[COLORS.primary, COLORS.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="w-24 h-24 rounded-[24px] items-center justify-center"
        >
          <Text className="text-white text-5xl font-bold" style={{ letterSpacing: -2 }}>
            TK
          </Text>
        </LinearGradient>
      </MotiView>

      {/* Text block */}
      <MotiView
        from={{ opacity: 0, translateY: 28 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ delay: 450, type: 'timing', duration: 700 }}
        className="items-center"
      >
        <MotiText
          className="text-3xl font-bold text-white tracking-widest text-center"
          style={{ letterSpacing: 6 }}
        >
          TIRTHA KSHETRA
        </MotiText>
        <View className="w-16 h-0.5 bg-white/40 rounded-full my-3" />
        <MotiText
          className="text-white/75 font-semibold text-center"
          style={{ letterSpacing: 4, fontSize: 11 }}
        >
          DIGITAL PLATFORM
        </MotiText>
      </MotiView>

      {/* Tagline */}
      <MotiView
        from={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1000, type: 'timing', duration: 600 }}
        className="absolute bottom-16 items-center"
      >
        <Text
          className="text-white/55 text-xs text-center"
          style={{ letterSpacing: 1.5 }}
        >
          YOUR PILGRIMAGE · PERFECTED
        </Text>
      </MotiView>
    </LinearGradient>
  );
};

export default SplashScreen;
