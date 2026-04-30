import React from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Mail } from 'lucide-react-native';

const LoginScreen = ({ navigation }) => {
  return (
    <SafeAreaView className="flex-1 bg-white">
      <LinearGradient
        colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']}
        className="flex-1 px-6 justify-center"
      >
        <MotiView
          from={{ translateY: 26 }}
          animate={{ translateY: 0 }}
          transition={{ type: 'timing', duration: 700 }}
          className="bg-white rounded-[32px] px-6 py-8"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 20 },
            shadowOpacity: Platform.OS === 'web' ? 0 : 0.12,
            shadowRadius: 28,
            elevation: 8,
            ...(Platform.OS === 'web' ? { boxShadow: '0 24px 60px rgba(26,26,26,0.12)' } : {}),
          }}
        >
          <View className="items-center">
          <View className="w-24 h-24 bg-primary items-center justify-center rounded-[28px] mb-6">
            <Text className="text-white text-3xl font-bold">TK</Text>
          </View>
          <Text className="text-3xl font-bold text-dark text-center">
            Welcome to Tirtha Kshetra
          </Text>
          <Text className="text-gray-500 text-center mt-2 text-lg">
            India&apos;s Premium Digital Pilgrimage Ecosystem
          </Text>
          </View>

          <View className="mt-10">
            <AnimatedButton
              title="Continue with Google"
              onPress={() => navigation.replace('MainTabs')}
              variant="outline"
              icon={<Mail size={24} color={COLORS.dark} />}
              style="mb-4 border-2 border-gray-100"
            />
            
            <AnimatedButton
              title="Sign in with Email"
              onPress={() => navigation.replace('MainTabs')}
              variant="primary"
              style="mt-4"
            />
            
            <TouchableOpacity className="mt-6 items-center">
              <Text className="text-gray-500 text-lg">
                Don&apos;t have an account? <Text className="text-primary font-bold">Register</Text>
              </Text>
            </TouchableOpacity>
          </View>

          <View className="items-center mt-10">
          <Text className="text-gray-400 text-sm text-center">
            By continuing, you agree to our Terms & Conditions
          </Text>
          </View>
        </MotiView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default LoginScreen;
