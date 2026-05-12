import React, { useState, useRef, useEffect } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, KeyboardAvoidingView, ScrollView } from 'react-native';
import { MotiView, AnimatePresence } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Mail, Lock, ChevronLeft, ShieldCheck, KeyRound, CheckCircle2 } from 'lucide-react-native';
import { authService } from '../api/services';
import { Snackbar } from 'react-native-paper';

const ForgotPasswordScreen = ({ navigation }) => {
  // Steps: 'email' -> 'verify'
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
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

  const validateEmail = (val) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  // STEP 1: Send OTP to email
  const handleSendOtp = async () => {
    if (!email) {
      showMsg('Please enter your email address', 'error');
      return;
    }
    if (!validateEmail(email)) {
      showMsg('Please enter a valid email address', 'error');
      return;
    }

    try {
      setLoading(true);
      const res = await authService.forgotPasswordSendOtp(email);
      setStep('verify');
      setTimer(600); // 10 minutes
      setIsOtpVerified(false);
      showMsg(res.message || 'OTP sent to your email', 'success');
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed to send OTP. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Verify OTP ONLY
  const handleVerifyOtp = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) {
      showMsg('Please enter the complete 6-digit OTP', 'error');
      return;
    }

    try {
      setLoading(true);
      await authService.forgotPasswordVerifyOtp(email, otpString);
      setIsOtpVerified(true);
      showMsg('OTP verified successfully!', 'success');
    } catch (err) {
      showMsg(err.response?.data?.error || 'Invalid or expired OTP.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // STEP 3: Reset Password
  const handleResetPassword = async () => {
    const otpString = otp.join('');

    if (!password) {
      showMsg('Please enter a new password', 'error');
      return;
    }
    if (password.length < 6) {
      showMsg('Password must be at least 6 characters', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showMsg('Passwords do not match', 'error');
      return;
    }

    try {
      setLoading(true);
      const res = await authService.forgotPasswordReset(email, otpString, password, confirmPassword);
      showMsg(res.message || 'Password reset successful!', 'success');
      setTimeout(() => {
        navigation.navigate('Login');
      }, 2000);
    } catch (err) {
      showMsg(err.response?.data?.error || 'Password reset failed. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (timer > 540) return; // Wait at least 60s before resend
    try {
      setLoading(true);
      const res = await authService.forgotPasswordSendOtp(email);
      setTimer(600);
      setOtp(['', '', '', '', '', '']);
      setIsOtpVerified(false);
      showMsg(res.message || 'New OTP sent', 'success');
    } catch (_err) {
      showMsg('Failed to resend OTP', 'error');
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
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center py-10">
            <MotiView
              from={{ opacity: 0, translateY: 30 }}
              animate={{ opacity: 1, translateY: 0 }}
              className="bg-white rounded-[36px] px-7 py-10"
              style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 24 }, shadowOpacity: 0.12, shadowRadius: 32, elevation: 10 }}
            >
              {/* Back Button */}
              <TouchableOpacity
                onPress={() => {
                  if (step === 'verify') {
                    setStep('email');
                    setOtp(['', '', '', '', '', '']);
                    setIsOtpVerified(false);
                    setPassword('');
                    setConfirmPassword('');
                  } else {
                    navigation.goBack();
                  }
                }}
                className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10"
              >
                <ChevronLeft size={20} color={COLORS.dark} />
              </TouchableOpacity>

              {/* Header */}
              <MotiView className="items-center mb-7">
                <LinearGradient colors={[COLORS.primary, COLORS.secondary]} className="w-16 h-16 items-center justify-center rounded-[20px] mb-4">
                  {step === 'email' ? (
                    <KeyRound size={28} color="white" />
                  ) : (
                    <ShieldCheck size={28} color="white" />
                  )}
                </LinearGradient>
                <Text className="text-2xl font-bold text-dark text-center">
                  {step === 'email' ? 'Forgot Password' : (isOtpVerified ? 'Set New Password' : 'Verify OTP')}
                </Text>
                <Text className="text-gray-500 mt-1 text-center font-medium">
                  {step === 'email'
                    ? 'Enter your email to receive a reset OTP'
                    : (isOtpVerified ? 'Secure your account with a new password' : `Enter the 6-digit code sent to\n${email}`)}
                </Text>
              </MotiView>

              {/* STEP 1: Email Input */}
              {step === 'email' ? (
                <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <View className="mb-8">
                    <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Email Address</Text>
                    <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                      <Mail size={18} color={COLORS.gray} />
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="devotee@example.com"
                        className="flex-1 p-4 text-dark font-medium"
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />
                    </View>
                  </View>

                  <AnimatedButton
                    title={loading ? 'Sending OTP...' : 'Send OTP'}
                    onPress={handleSendOtp}
                    variant="primary"
                    disabled={loading}
                  />

                  <TouchableOpacity className="mt-6 items-center" onPress={() => navigation.navigate('Login')}>
                    <Text className="text-gray-500 text-sm">
                      Remember your password? <Text className="text-primary font-bold">Sign In</Text>
                    </Text>
                  </TouchableOpacity>
                </MotiView>
              ) : (
                /* STEP 2 & 3: OTP Verification and Password Reset */
                <View>
                  {/* OTP Section (Always visible in verify step, but disabled after verification) */}
                  <MotiView 
                    animate={{ opacity: isOtpVerified ? 0.6 : 1 }}
                    className="mb-6"
                  >
                    <View className="flex-row justify-between items-center mb-2">
                      <Text className="text-gray-500 font-bold ml-1 text-xs uppercase tracking-widest">Verification Code</Text>
                      {isOtpVerified && (
                        <MotiView from={{ scale: 0 }} animate={{ scale: 1 }} className="flex-row items-center">
                          <CheckCircle2 size={14} color="#10B981" />
                          <Text className="text-green-500 text-xs font-bold ml-1">Verified</Text>
                        </MotiView>
                      )}
                    </View>
                    
                    <View className="flex-row justify-between mb-2">
                      {otp.map((digit, i) => (
                        <TextInput
                          key={i}
                          ref={el => otpRefs.current[i] = el}
                          value={digit}
                          onChangeText={v => handleOtpInput(v, i)}
                          onKeyPress={e => handleKeyPress(e, i)}
                          keyboardType="numeric"
                          maxLength={1}
                          editable={!isOtpVerified}
                          className={`w-10 h-12 bg-gray-50 border ${isOtpVerified ? 'border-green-100' : 'border-gray-200'} rounded-xl text-center text-lg font-bold text-dark`}
                        />
                      ))}
                    </View>
                    
                    {!isOtpVerified && (
                      <View className="items-center mt-2">
                        {timer > 0 ? (
                          <Text className="text-gray-400 text-xs font-medium">OTP expires in <Text className="text-primary">{formatTime(timer)}</Text></Text>
                        ) : (
                          <Text className="text-red-400 text-xs font-medium">OTP expired. Please resend.</Text>
                        )}
                      </View>
                    )}
                  </MotiView>

                  {!isOtpVerified ? (
                    <MotiView from={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <AnimatedButton
                        title={loading ? 'Verifying...' : 'Verify OTP'}
                        onPress={handleVerifyOtp}
                        variant="primary"
                        disabled={loading || timer === 0}
                      />
                      
                      <TouchableOpacity
                        onPress={handleResendOtp}
                        className={`mt-6 items-center ${timer > 540 ? 'opacity-50' : ''}`}
                        disabled={loading || timer > 540}
                      >
                        <Text className="text-primary font-bold">
                          {timer > 540 ? `Resend in ${timer - 540}s` : 'Resend OTP Code'}
                        </Text>
                      </TouchableOpacity>
                    </MotiView>
                  ) : (
                    /* Password Section (Revealed after OTP verification) */
                    <MotiView 
                      from={{ opacity: 0, height: 0, scale: 0.95 }}
                      animate={{ opacity: 1, height: 'auto', scale: 1 }}
                      transition={{ type: 'timing', duration: 400 }}
                    >
                      {/* New Password */}
                      <View className="mb-4">
                        <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">New Password</Text>
                        <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                          <Lock size={18} color={COLORS.gray} />
                          <TextInput
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Min. 6 characters"
                            secureTextEntry
                            className="flex-1 p-4 text-dark font-medium"
                          />
                        </View>
                      </View>

                      {/* Confirm Password */}
                      <View className="mb-8">
                        <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Confirm Password</Text>
                        <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
                          <Lock size={18} color={COLORS.gray} />
                          <TextInput
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder="Re-enter password"
                            secureTextEntry
                            className="flex-1 p-4 text-dark font-medium"
                          />
                        </View>
                      </View>

                      <AnimatedButton
                        title={loading ? 'Resetting...' : 'Reset Password'}
                        onPress={handleResetPassword}
                        variant="primary"
                        disabled={loading}
                      />
                    </MotiView>
                  )}
                </View>
              )}

              <Text className="text-gray-400 text-[10px] text-center mt-8 leading-4">
                By continuing, you agree to our <Text className="text-primary font-medium">Terms</Text> and <Text className="text-primary font-medium">Privacy Policy</Text>
              </Text>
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

export default ForgotPasswordScreen;
