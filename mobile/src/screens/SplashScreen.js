import React, { useEffect } from 'react';
import { Text } from 'react-native';
import { MotiView, MotiText } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import { StatusBar } from 'expo-status-bar';

const SplashScreen = ({ navigation }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('Login');
    }, 2000);
    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <LinearGradient
      colors={[COLORS.primary, COLORS.secondary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className="flex-1 items-center justify-center px-8"
    >
      <StatusBar style="light" />
      <MotiView
        from={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'timing', duration: 900 }}
        className="w-36 h-36 bg-white/95 items-center justify-center rounded-[32px]"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 22 },
          shadowOpacity: 0.18,
          shadowRadius: 28,
          elevation: 12,
        }}
      >
        <Text className="text-primary text-5xl font-bold">TK</Text>
      </MotiView>
      
      <MotiView
        from={{ opacity: 0, translateY: 20 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ delay: 500, type: 'timing', duration: 800 }}
        className="mt-8 items-center"
      >
        <MotiText 
          className="text-3xl font-bold text-white tracking-widest"
        >
          TIRTHA KSHETRA
        </MotiText>
        <MotiText 
          className="text-white/80 font-bold tracking-[6px] mt-2"
        >
          DIGITAL PLATFORM
        </MotiText>
      </MotiView>
    </LinearGradient>
  );
};

export default SplashScreen;
