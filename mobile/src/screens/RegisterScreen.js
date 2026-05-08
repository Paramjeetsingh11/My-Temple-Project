import React, { useState, useRef } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, Alert, ScrollView, KeyboardAvoidingView } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { User, Mail, Lock, ChevronLeft, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { authService } from '../api/services';

const RegisterScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef([]);

  const handleInitialRegister = async () => {
    if (!name || !email || !password) {
      Alert.alert("Missing Fields", "Please fill in all details to create your account.");
      return;
    }
    
    try {
      setLoading(true);
      await authService.register(name, email, password);
      setOtpSent(true);
      Alert.alert("OTP Sent", "A 6-digit verification code has been sent to your email.");
    } catch (err) {
      Alert.alert("Registration Error", err.response?.data?.error || "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) return;

    try {
      setLoading(true);
      await authService.verifyRegisterOtp(email, otpString);
      Alert.alert("Success", "Account verified! You can now sign in.", [
        { text: "Sign In Now", onPress: () => navigation.navigate('Login') }
      ]);
    } catch (err) {
      Alert.alert("Verification Failed", "Incorrect or expired OTP.");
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center py-10">
            <MotiView
              from={{ opacity: 0, translateY: 30 }}
              animate={{ opacity: 1, translateY: 0 }}
              className="bg-white rounded-[36px] px-7 py-10"
              style={{
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 24 },
                shadowOpacity: 0.12,
                shadowRadius: 32,
                elevation: 10,
              }}
            >
              <TouchableOpacity onPress={() => navigation.goBack()} className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10">
                <ChevronLeft size={20} color={COLORS.dark} />
              </TouchableOpacity>

              <MotiView className="items-center mb-7">
                <View className="w-16 h-16 bg-orange-50 items-center justify-center rounded-2xl mb-4">
                  {otpSent ? <ShieldCheck size={32} color={COLORS.primary} /> : <User size={32} color={COLORS.primary} />}
                </View>
                <Text className="text-3xl font-bold text-dark text-center" style={{ letterSpacing: -0.6 }}>
                  {otpSent ? "Verify Email" : "Create Account"}
                </Text>
                <Text className="text-gray-500 mt-1 text-center font-medium">
                  {otpSent ? `Enter the code sent to ${email}` : "Join the Tirtha Kshetra community"}
                </Text>
              </MotiView>

              <View className="space-y-4">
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

                    <AnimatedButton title={loading ? "Creating..." : "Register Free"} onPress={handleInitialRegister} variant="primary" icon={<ArrowRight size={20} color="white" />} />
                  </MotiView>
                ) : (
                  <MotiView from={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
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
                    <AnimatedButton title={loading ? "Verifying..." : "Verify & Complete"} onPress={handleVerifyOtp} variant="primary" />
                    <TouchableOpacity onPress={() => setOtpSent(false)} className="mt-6 items-center">
                      <Text className="text-primary font-bold">Edit Details</Text>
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
    </SafeAreaView>
  );
};

export default RegisterScreen;
