import React, { useState, useRef, useEffect } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, ActivityIndicator, ScrollView, KeyboardAvoidingView } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { User, Mail, Lock, ChevronLeft, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { authService } from '../api/services';
import { Snackbar } from 'react-native-paper';

const RegisterScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(0);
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

  const handleInitialRegister = async () => {
    if (!name || !email || !password) {
      showMsg("Please fill in all details", "error");
      return;
    }
    if (password.length < 6) {
      showMsg("Password must be at least 6 characters", "error");
      return;
    }
    
    try {
      setLoading(true);
      const res = await authService.register(name, email, password);
      setOtpSent(true);
      setTimer(300);
      showMsg(res.message || "OTP sent to your email", "success");
    } catch (err) {
      showMsg(err.response?.data?.error || "Registration failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) {
      showMsg("Please enter 6-digit OTP", "error");
      return;
    }

    try {
      setLoading(true);
      const res = await authService.verifyRegisterOtp(email, otpString);
      showMsg("Account verified successfully!", "success");
      setTimeout(() => {
        navigation.navigate('Login');
      }, 2000);
    } catch (err) {
      showMsg(err.response?.data?.error || "Verification failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (timer > 270) return;
    try {
      setLoading(true);
      const res = await authService.resendOtp(email, 'register');
      setTimer(300);
      showMsg(res.message || "New OTP sent", "success");
    } catch (err) {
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center py-10">
            <MotiView
              from={{ opacity: 0, translateY: 30 }}
              animate={{ opacity: 1, translateY: 0 }}
              className="bg-white rounded-[36px] px-7 py-10"
              style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 24 }, shadowOpacity: 0.12, shadowRadius: 32, elevation: 10 }}
            >
              <TouchableOpacity onPress={() => {
                  if (otpSent) setOtpSent(false);
                  else navigation.goBack();
              }} className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10">
                <ChevronLeft size={20} color={COLORS.dark} />
              </TouchableOpacity>

              <MotiView className="items-center mb-7">
                <View className="w-16 h-16 bg-orange-50 items-center justify-center rounded-2xl mb-4">
                  {otpSent ? <ShieldCheck size={32} color={COLORS.primary} /> : <User size={32} color={COLORS.primary} />}
                </View>
                <Text className="text-2xl font-bold text-dark text-center">
                  {otpSent ? "Verify Email" : "Create Account"}
                </Text>
                <Text className="text-gray-500 mt-1 text-center font-medium">
                  {otpSent ? `Enter the code sent to\n${email}` : "Join the Tirtha Kshetra community"}
                </Text>
              </MotiView>

              <View>
                {!otpSent ? (
                  <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <View className="mb-4">
                      <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Full Name</Text>
                      <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                        <User size={18} color={COLORS.gray} />
                        <TextInput value={name} onChangeText={setName} placeholder="John Doe" className="flex-1 p-4 text-dark font-medium" />
                      </View>
                    </View>

                    <View className="mb-4">
                      <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Email Address</Text>
                      <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                        <Mail size={18} color={COLORS.gray} />
                        <TextInput value={email} onChangeText={setEmail} placeholder="devotee@example.com" className="flex-1 p-4 text-dark font-medium" autoCapitalize="none" keyboardType="email-address" />
                      </View>
                    </View>

                    <View className="mb-8">
                      <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Password</Text>
                      <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                        <Lock size={18} color={COLORS.gray} />
                        <TextInput value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry className="flex-1 p-4 text-dark font-medium" />
                      </View>
                    </View>

                    <AnimatedButton 
                        title={loading ? "Creating..." : "Register Free"} 
                        onPress={handleInitialRegister} 
                        variant="primary" 
                        disabled={loading}
                        icon={<ArrowRight size={20} color="white" />} 
                    />
                  </MotiView>
                ) : (
                  <MotiView from={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                    <View className="flex-row justify-between mb-6">
                      {otp.map((digit, i) => (
                        <TextInput
                          key={i}
                          ref={el => otpRefs.current[i] = el}
                          value={digit}
                          onChangeText={v => handleOtpInput(v, i)}
                          onKeyPress={e => handleKeyPress(e, i)}
                          keyboardType="numeric"
                          maxLength={1}
                          className="w-10 h-12 bg-gray-50 border border-gray-200 rounded-xl text-center text-lg font-bold text-dark"
                        />
                      ))}
                    </View>

                    <View className="items-center mb-6">
                        {timer > 0 ? (
                          <Text className="text-gray-400 text-xs font-medium">OTP expires in <Text className="text-primary">{formatTime(timer)}</Text></Text>
                        ) : (
                          <Text className="text-red-400 text-xs font-medium">OTP expired. Please resend.</Text>
                        )}
                    </View>

                    <AnimatedButton 
                        title={loading ? "Verifying..." : "Verify & Complete"} 
                        onPress={handleVerifyOtp} 
                        variant="primary" 
                        disabled={loading || timer === 0}
                    />

                    <TouchableOpacity 
                        onPress={handleResendOtp} 
                        className={`mt-6 items-center ${timer > 270 ? 'opacity-50' : ''}`}
                        disabled={loading || timer > 270}
                    >
                        <Text className="text-primary font-bold">
                            {timer > 270 ? `Resend in ${timer - 270}s` : "Resend OTP Code"}
                        </Text>
                    </TouchableOpacity>
                  </MotiView>
                )}

                {!otpSent && (
                  <TouchableOpacity className="mt-6 items-center" onPress={() => navigation.navigate('Login')}>
                    <Text className="text-gray-500 text-sm">Already have an account? <Text className="text-primary font-bold">Sign In</Text></Text>
                  </TouchableOpacity>
                )}
              </View>
            </MotiView>
          </LinearGradient>
        </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        duration={3000}
        style={{ backgroundColor: snackbar.type === 'error' ? '#EF4444' : (snackbar.type === 'success' ? '#10B981' : '#333'), borderRadius: 12 }}
      >
        {snackbar.message}
      </Snackbar>
    </SafeAreaView>
  );
};

export default RegisterScreen;
