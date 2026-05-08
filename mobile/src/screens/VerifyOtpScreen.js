import React, { useState, useRef } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { ChevronLeft, ShieldCheck, RefreshCw } from 'lucide-react-native';
import { authService } from '../api/services';
import apiClient from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VerifyOtpScreen = ({ route, navigation }) => {
  const { email } = route.params;
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef([]);

  const handleOtpChange = (value, index) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value !== '' && index < 5) {
      inputRefs.current[index + 1].focus();
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && index > 0 && otp[index] === '') {
      inputRefs.current[index - 1].focus();
    }
  };

  const handleVerify = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) {
      Alert.alert("Incomplete OTP", "Please enter the full 6-digit code sent to your email.");
      return;
    }

    try {
      setLoading(true);
      const authData = await authService.verifyOtp(email, otpString);
      
      // Save session
      await AsyncStorage.setItem('token', authData.token);
      await AsyncStorage.setItem('user', JSON.stringify(authData.user));
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
      
      Alert.alert("Account Verified", "Welcome to Tirtha Kshetra! Your account is now active.", [
        { text: "Let's Go", onPress: () => navigation.replace('MainTabs') }
      ]);
    } catch (err) {
      console.error("Verification failed:", err);
      Alert.alert("Verification Failed", err.response?.data?.error || "Invalid OTP. Please check and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      setLoading(true);
      await authService.resendOtp(email);
      Alert.alert("OTP Resent", "A new 6-digit code has been sent to your email.");
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0].focus();
    } catch (err) {
      Alert.alert("Error", "Unable to resend OTP. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center">
          <MotiView
            from={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[36px] px-7 py-10"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 24 },
              shadowOpacity: 0.12,
              shadowRadius: 32,
              elevation: 10,
              ...(Platform.OS === 'web' ? { boxShadow: '0 28px 70px rgba(26,26,26,0.12)' } : {}),
            }}
          >
            <TouchableOpacity onPress={() => navigation.goBack()} className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10">
              <ChevronLeft size={20} color={COLORS.dark} />
            </TouchableOpacity>

            <MotiView className="items-center mb-8">
              <View className="w-16 h-16 bg-orange-50 items-center justify-center rounded-2xl mb-4">
                <ShieldCheck size={32} color={COLORS.primary} />
              </View>
              <Text className="text-3xl font-bold text-dark text-center">Verify Email</Text>
              <Text className="text-gray-500 mt-2 text-center">Enter the 6-digit code sent to</Text>
              <Text className="text-primary font-bold text-center">{email}</Text>
            </MotiView>

            <View className="flex-row justify-between mb-8">
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => (inputRefs.current[index] = ref)}
                  value={digit}
                  onChangeText={(v) => handleOtpChange(v, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  keyboardType="numeric"
                  maxLength={1}
                  className="w-12 h-14 bg-gray-50 border border-gray-100 rounded-xl text-center text-xl font-bold text-dark"
                  style={{ textAlign: 'center' }}
                />
              ))}
            </View>

            <AnimatedButton title={loading ? "Verifying..." : "Verify & Activate"} onPress={handleVerify} variant="primary" />

            <TouchableOpacity className="mt-8 flex-row items-center justify-center" onPress={handleResend} disabled={loading}>
              <RefreshCw size={16} color={COLORS.gray} style={{ marginRight: 8 }} />
              <Text className="text-gray-500 font-medium">Didn't receive code? <Text className="text-primary font-bold">Resend</Text></Text>
            </TouchableOpacity>
          </MotiView>
        </LinearGradient>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default VerifyOtpScreen;
