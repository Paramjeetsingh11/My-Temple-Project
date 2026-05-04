import React, { useState } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Globe, Mail, Lock, Star, ChevronLeft } from 'lucide-react-native';
import { authService } from '../api/services';
import apiClient from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LoginScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState('user@example.com');
  const [password, setPassword] = useState('user123');

  const handleLogin = async () => {
    try {
      setLoading(true);
      const authData = await authService.login(email, password);
      
      // Store token
      await AsyncStorage.setItem('token', authData.token);
      await AsyncStorage.setItem('user', JSON.stringify(authData.user));
      
      // Update axios headers
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
      
      navigation.replace('MainTabs');
    } catch (err) {
      console.error("Login failed:", err);
      Alert.alert("Login Failed", "Please check your credentials and try again.");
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
          {showEmailLogin && (
            <TouchableOpacity 
              onPress={() => setShowEmailLogin(false)}
              className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10"
            >
              <ChevronLeft size={20} color={COLORS.dark} />
            </TouchableOpacity>
          )}

          <MotiView className="items-center mb-7">
            <LinearGradient
              colors={[COLORS.primary, COLORS.secondary]}
              className="w-20 h-20 items-center justify-center rounded-[24px] mb-4"
            >
              <Text className="text-white text-2xl font-bold">TK</Text>
            </LinearGradient>

            <Text className="text-3xl font-bold text-dark text-center" style={{ letterSpacing: -0.6 }}>
              {showEmailLogin ? "Sign In" : "Welcome to"}
            </Text>
            {!showEmailLogin && (
              <Text className="text-3xl font-bold text-center" style={{ color: COLORS.primary, letterSpacing: -0.6 }}>
                Tirtha Kshetra
              </Text>
            )}
          </MotiView>

          {showEmailLogin ? (
            <MotiView
              from={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-4"
            >
              <View>
                <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Email Address</Text>
                <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                  <Mail size={18} color={COLORS.gray} />
                  <TextInput 
                    value={email}
                    onChangeText={setEmail}
                    placeholder="devotee@example.com"
                    className="flex-1 p-4 text-dark font-medium"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <View className="mt-4">
                <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Password</Text>
                <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                  <Lock size={18} color={COLORS.gray} />
                  <TextInput 
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    secureTextEntry
                    className="flex-1 p-4 text-dark font-medium"
                  />
                </View>
              </View>

              <View className="mt-8">
                <AnimatedButton
                  title={loading ? "Authenticating..." : "Sign In"}
                  onPress={handleLogin}
                  variant="primary"
                />
              </View>
            </MotiView>
          ) : (
            <MotiView
              from={{ opacity: 0, translateY: 18 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ delay: 280 }}
            >
              <AnimatedButton
                title="Continue with Google"
                onPress={() => handleLogin()} // Mocked for now
                variant="outline"
                icon={<Globe size={22} color={COLORS.dark} />}
                style="mb-3"
              />
              <AnimatedButton
                title="Sign in with Email"
                onPress={() => setShowEmailLogin(true)}
                variant="primary"
                icon={<Mail size={20} color={COLORS.white} />}
              />
              <TouchableOpacity className="mt-6 items-center">
                <Text className="text-gray-500 text-sm">
                  Don't have an account? <Text className="text-primary font-bold">Register free</Text>
                </Text>
              </TouchableOpacity>
            </MotiView>
          )}

          <Text className="text-gray-400 text-xs text-center mt-8 leading-5">
            By continuing, you agree to our <Text className="text-primary">Terms</Text> and <Text className="text-primary">Privacy Policy</Text>
          </Text>
        </MotiView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default LoginScreen;
