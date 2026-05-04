import React from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Globe, Mail, Star } from 'lucide-react-native';
import { authService } from '../api/services';
import apiClient from '../api/client';

const LoginScreen = ({ navigation }) => {
  const [loading, setLoading] = React.useState(false);

  const handleLogin = async (email = 'user@example.com', password = 'user123') => {
    try {
      setLoading(true);
      const authData = await authService.login(email, password);
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
      navigation.replace('MainTabs');
    } catch (err) {
      console.error("Login failed:", err);
      // In real app, show error alert
      navigation.replace('MainTabs'); // Fallback for demo
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <LinearGradient
        colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']}
        className="flex-1 px-6 justify-center"
      >
        {/* Background decorative circles */}
        <View
          style={{
            position: 'absolute',
            width: 320,
            height: 320,
            borderRadius: 160,
            backgroundColor: 'rgba(255,122,0,0.05)',
            top: -80,
            right: -80,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: 'rgba(201,162,39,0.06)',
            bottom: 40,
            left: -60,
          }}
        />

        <MotiView
          from={{ opacity: 0, translateY: 30, scale: 0.96 }}
          animate={{ opacity: 1, translateY: 0, scale: 1 }}
          transition={{ type: 'spring', damping: 18, stiffness: 140 }}
          className="bg-white rounded-[36px] px-7 py-10"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 24 },
            shadowOpacity: Platform.OS === 'web' ? 0 : 0.12,
            shadowRadius: 32,
            elevation: 10,
            ...(Platform.OS === 'web' ? { boxShadow: '0 28px 70px rgba(26,26,26,0.12)' } : {}),
          }}
        >
          {/* Logo */}
          <MotiView
            from={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 14, stiffness: 150, delay: 120 }}
            className="items-center mb-7"
          >
            <LinearGradient
              colors={[COLORS.primary, COLORS.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              className="w-24 h-24 items-center justify-center rounded-[28px] mb-5"
              style={{
                shadowColor: COLORS.primary,
                shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.35,
                shadowRadius: 20,
                elevation: 8,
              }}
            >
              <Text className="text-white text-3xl font-bold">TK</Text>
            </LinearGradient>

            <Text
              className="text-3xl font-bold text-dark text-center"
              style={{ letterSpacing: -0.6 }}
            >
              Welcome to
            </Text>
            <Text
              className="text-3xl font-bold text-center"
              style={{ color: COLORS.primary, letterSpacing: -0.6 }}
            >
              Tirtha Kshetra
            </Text>
            <Text className="text-gray-400 text-center mt-2 text-sm font-medium">
              India&apos;s Premium Digital Pilgrimage Ecosystem
            </Text>

            {/* Social proof */}
            <View className="flex-row items-center mt-4 bg-orange-50 px-4 py-2 rounded-full">
              <Star size={13} color={COLORS.secondary} fill={COLORS.secondary} />
              <Text className="text-primary font-bold text-xs ml-1.5">
                10,000+ devotees · 4.9 ★
              </Text>
            </View>
          </MotiView>

          {/* Buttons */}
          <MotiView
            from={{ opacity: 0, translateY: 18 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 420, delay: 280 }}
          >
            <AnimatedButton
              title={loading ? "Connecting..." : "Continue with Google"}
              onPress={() => handleLogin()}
              variant="outline"
              icon={<Globe size={22} color={COLORS.dark} />}
              style="mb-3"
            />
            <AnimatedButton
              title={loading ? "Connecting..." : "Sign in with Email"}
              onPress={() => handleLogin()}
              variant="primary"
              icon={<Mail size={20} color={COLORS.white} />}
            />
            <TouchableOpacity className="mt-6 items-center" onPress={() => handleLogin()}>
              <Text className="text-gray-500 text-sm">
                Don&apos;t have an account?{' '}
                <Text className="text-primary font-bold">Register free</Text>
              </Text>
            </TouchableOpacity>
          </MotiView>

          {/* Terms */}
          <Text className="text-gray-400 text-xs text-center mt-8 leading-5">
            By continuing, you agree to our{' '}
            <Text className="text-primary">Terms & Conditions</Text>
            {' '}and{' '}
            <Text className="text-primary">Privacy Policy</Text>
          </Text>
        </MotiView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default LoginScreen;
