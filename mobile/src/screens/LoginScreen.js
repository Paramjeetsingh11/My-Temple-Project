import React, { useState, useRef } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Globe, Mail, Lock, ChevronLeft } from 'lucide-react-native';
import { authService } from '../api/services';
import apiClient from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LoginScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [showGoogleAccounts, setShowGoogleAccounts] = useState(false);
  const [email, setEmail] = useState('user@example.com');
  const [password, setPassword] = useState('user123');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef([]);

  const handleInitialLogin = async () => {
    try {
      setLoading(true);
      await authService.login(email, password);
      setOtpSent(true);
      Alert.alert("Step 1 Complete", "Password verified. A 6-digit login code has been sent to your email.");
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.unverified) {
        Alert.alert("Account Unverified", "Please verify your registration first.", [
          { text: "Verify Now", onPress: () => navigation.navigate('Register', { email, step: 'otp' }) }
        ]);
      } else {
        Alert.alert("Login Failed", "Invalid email or password.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFinalVerify = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) return;

    try {
      setLoading(true);
      const authData = await authService.verifyLoginOtp(email, otpString);
      
      await AsyncStorage.setItem('token', authData.token);
      await AsyncStorage.setItem('user', JSON.stringify(authData.user));
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
      
      navigation.replace('MainTabs');
    } catch (err) {
      Alert.alert("Verification Failed", "Incorrect or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (accEmail) => {
    try {
      setLoading(true);
      setShowGoogleAccounts(false);
      const authData = await authService.googleLogin({
        email: accEmail,
        name: accEmail.split('@')[0],
        googleId: `g_${Math.random().toString(36).substring(7)}`
      });
      
      await AsyncStorage.setItem('token', authData.token);
      await AsyncStorage.setItem('user', JSON.stringify(authData.user));
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
      
      navigation.replace('MainTabs');
    } catch (err) {
      Alert.alert("Google Login Failed", "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpInput = (value, index) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1].focus();
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      {showGoogleAccounts && (
        <View className="absolute inset-0 bg-black/50 z-50 items-center justify-center px-6" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
            <MotiView from={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full rounded-[32px] p-8">
                <Text className="text-xl font-bold text-dark mb-4">Choose an account</Text>
                <Text className="text-gray-500 mb-6">to continue to <Text className="text-primary font-bold">Tirtha Kshetra</Text></Text>
                
                {['devotee@gmail.com', 'spiritual.user@gmail.com'].map((acc) => (
                    <TouchableOpacity key={acc} onPress={() => handleGoogleLogin(acc)} className="flex-row items-center p-4 bg-gray-50 rounded-2xl mb-3 border border-gray-100">
                        <View className="w-10 h-10 bg-orange-100 rounded-full items-center justify-center mr-4">
                            <Text className="text-primary font-bold">{acc[0].toUpperCase()}</Text>
                        </View>
                        <Text className="text-dark font-medium">{acc}</Text>
                    </TouchableOpacity>
                ))}
                
                <TouchableOpacity onPress={() => setShowGoogleAccounts(false)} className="mt-4 p-4 items-center">
                    <Text className="text-gray-400 font-bold">Cancel</Text>
                </TouchableOpacity>
            </MotiView>
        </View>
      )}

      <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center">
        <MotiView from={{ opacity: 0, translateY: 30 }} animate={{ opacity: 1, translateY: 0 }} className="bg-white rounded-[36px] px-7 py-10" style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 24 }, shadowOpacity: 0.12, shadowRadius: 32, elevation: 10 }}>
          {showEmailLogin && (
            <TouchableOpacity onPress={() => { setShowEmailLogin(false); setOtpSent(false); }} className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10">
              <ChevronLeft size={20} color={COLORS.dark} />
            </TouchableOpacity>
          )}

          <MotiView className="items-center mb-7">
            <LinearGradient colors={[COLORS.primary, COLORS.secondary]} className="w-20 h-20 items-center justify-center rounded-[24px] mb-4">
              <Text className="text-white text-2xl font-bold">TK</Text>
            </LinearGradient>
            <Text className="text-3xl font-bold text-dark text-center">{showEmailLogin ? (otpSent ? "Verify Identity" : "Welcome Back") : "Welcome to"}</Text>
            {!showEmailLogin && <Text className="text-3xl font-bold text-center" style={{ color: COLORS.primary }}>Tirtha Kshetra</Text>}
          </MotiView>

          {showEmailLogin ? (
            <View>
              {!otpSent ? (
                <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <View className="mb-4">
                    <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Email Address</Text>
                    <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                      <Mail size={18} color={COLORS.gray} />
                      <TextInput value={email} onChangeText={setEmail} placeholder="devotee@example.com" className="flex-1 p-4 text-dark font-medium" autoCapitalize="none" />
                    </View>
                  </View>

                  <View className="mb-8">
                    <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Password</Text>
                    <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                      <Lock size={18} color={COLORS.gray} />
                      <TextInput value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry className="flex-1 p-4 text-dark font-medium" />
                    </View>
                  </View>

                  <AnimatedButton title={loading ? "Verifying..." : "Sign In & Send OTP"} onPress={handleInitialLogin} variant="primary" />
                </MotiView>
              ) : (
                <MotiView from={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                  <Text className="text-gray-500 text-center mb-6">Security code sent to {email}</Text>
                  <View className="flex-row justify-between mb-8">
                    {otp.map((digit, i) => (
                      <TextInput
                        key={i}
                        ref={el => otpRefs.current[i] = el}
                        value={digit}
                        onChangeText={v => handleOtpInput(v, i)}
                        keyboardType="numeric"
                        maxLength={1}
                        className="w-10 h-12 bg-gray-50 border border-gray-100 rounded-xl text-center text-lg font-bold text-dark"
                      />
                    ))}
                  </View>
                  <AnimatedButton title={loading ? "Logging in..." : "Verify & Login"} onPress={handleFinalVerify} variant="primary" />
                  <TouchableOpacity onPress={() => setOtpSent(false)} className="mt-4 items-center">
                    <Text className="text-primary font-bold">Back to Credentials</Text>
                  </TouchableOpacity>
                </MotiView>
              )}
            </View>
          ) : (
            <MotiView from={{ opacity: 0, translateY: 18 }} animate={{ opacity: 1, translateY: 0 }} transition={{ delay: 280 }}>
              <AnimatedButton title="Continue with Google" onPress={() => setShowGoogleAccounts(true)} variant="outline" icon={<Globe size={22} color={COLORS.dark} />} style="mb-3" />
              <AnimatedButton title="Sign in with Email" onPress={() => setShowEmailLogin(true)} variant="primary" icon={<Mail size={20} color={COLORS.white} />} />
              <TouchableOpacity className="mt-6 items-center" onPress={() => navigation.navigate('Register')}>
                <Text className="text-gray-500 text-sm">Don't have an account? <Text className="text-primary font-bold">Register free</Text></Text>
              </TouchableOpacity>
            </MotiView>
          )}

          <Text className="text-gray-400 text-xs text-center mt-8 leading-5">By continuing, you agree to our <Text className="text-primary">Terms</Text> and <Text className="text-primary">Privacy Policy</Text></Text>
        </MotiView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default LoginScreen;
