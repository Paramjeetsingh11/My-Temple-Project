import React, { useState, useRef, useEffect } from 'react';
import { View, Text, SafeAreaView, TouchableOpacity, TextInput } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { ShieldCheck, ChevronLeft } from 'lucide-react-native';
import { authService } from '../api/services';
import { Snackbar } from 'react-native-paper';
import { useAuth } from '../context/AuthContext';
import { redirectAfterAuth } from '../utils/authRouting';

const VerifyOtpScreen = ({ route, navigation }) => {
  const { email, purpose } = route.params || {};
  const auth = useAuth();
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(300);
  const [snackbar, setSnackbar] = useState({ visible: false, message: '', type: 'default' });
  const otpRefs = useRef([]);

  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  const showMsg = (message, type = 'default') => {
    setSnackbar({ visible: true, message, type });
  };

  const handleVerify = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) return;

    try {
      setLoading(true);
      if (purpose === 'register') {
        await authService.verifyRegisterOtp(email, otpString);
        showMsg("Email verified! You can now login.", "success");
        setTimeout(() => navigation.navigate('Login'), 1500);
      } else {
        const authData = await auth.verifyOtp(email, otpString);
        showMsg("Login successful!", "success");
        setTimeout(() => {
          redirectAfterAuth(navigation, authData.user);
        }, 1000);
      }
    } catch (err) {
      showMsg(err.response?.data?.error || "Verification failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 270) return;
    try {
      setLoading(true);
      await authService.resendOtp(email, purpose || 'login');
      setTimer(300);
      showMsg("New OTP sent successfully", "success");
    } catch (_err) {
      showMsg("Failed to resend OTP", "error");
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

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1].focus();
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center">
        <MotiView from={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-[32px] p-8 shadow-xl">
          <TouchableOpacity onPress={() => navigation.goBack()} className="mb-6">
            <ChevronLeft size={24} color={COLORS.dark} />
          </TouchableOpacity>

          <View className="items-center mb-8">
            <View className="w-16 h-16 bg-orange-50 items-center justify-center rounded-2xl mb-4">
              <ShieldCheck size={32} color={COLORS.primary} />
            </View>
            <Text className="text-2xl font-bold text-dark">Verify Identity</Text>
            <Text className="text-gray-500 text-center mt-2">Enter the code sent to {email}</Text>
          </View>

          <View className="flex-row justify-between mb-8">
            {otp.map((digit, i) => (
              <TextInput
                key={i}
                ref={el => otpRefs.current[i] = el}
                value={digit}
                onChangeText={v => handleOtpInput(v, i)}
                onKeyPress={e => handleKeyPress(e, i)}
                keyboardType="numeric"
                maxLength={1}
                className="w-10 h-12 bg-gray-50 border border-gray-100 rounded-xl text-center text-lg font-bold text-dark"
              />
            ))}
          </View>

          <View className="items-center mb-8">
            <Text className="text-gray-400">
              {timer > 0 ? `Code expires in ${formatTime(timer)}` : "Code expired"}
            </Text>
          </View>

          <AnimatedButton 
            title={loading ? "Verifying..." : "Verify Code"} 
            onPress={handleVerify} 
            variant="primary" 
            disabled={loading || timer === 0} 
          />

          <TouchableOpacity onPress={handleResend} disabled={timer > 270} className="mt-6 items-center">
            <Text className={`font-bold ${timer > 270 ? 'text-gray-300' : 'text-primary'}`}>
              {timer > 270 ? `Resend in ${timer - 270}s` : "Resend OTP"}
            </Text>
          </TouchableOpacity>
        </MotiView>
      </LinearGradient>

      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        duration={3000}
        style={{ backgroundColor: snackbar.type === 'error' ? '#EF4444' : (snackbar.type === 'success' ? '#10B981' : '#333') }}
      >
        {snackbar.message}
      </Snackbar>
    </SafeAreaView>
  );
};

export default VerifyOtpScreen;
