import React, { useState, useRef, useEffect } from 'react';
import { Platform, View, Text, SafeAreaView, TouchableOpacity, TextInput, KeyboardAvoidingView, ScrollView } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Globe, Mail, Lock, ChevronLeft } from 'lucide-react-native';
import { authService } from '../api/services';
import apiClient from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Snackbar } from 'react-native-paper';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as ExpoLinking from 'expo-linking';
import { GOOGLE_WEB_CLIENT_ID, getExpoAuthProxyUrl, getNativeRedirectUri } from '../config';
import { redirectAfterAuth } from '../utils/authRouting';

WebBrowser.maybeCompleteAuthSession();

const getParamFromUrl = (url, key) => {
  const parsed = ExpoLinking.parse(url);
  if (parsed.queryParams?.[key]) return parsed.queryParams[key];

  const marker = url.includes('#') ? '#' : '?';
  const [, paramString = ''] = url.split(marker);
  const params = new URLSearchParams(paramString);
  return params.get(key);
};

const LoginScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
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

  const handleInitialLogin = async () => {
    if (!email || !password) {
      showMsg("Please enter email and password", "error");
      return;
    }
    try {
      setLoading(true);
      const res = await authService.login(email, password);
      setOtpSent(true);
      setTimer(300); // 5 minutes
      showMsg(res.message || "OTP sent to your email", "success");
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.unverified) {
        showMsg("Please verify your account first", "error");
        setTimeout(() => {
          navigation.navigate('Register', { email, step: 'otp' });
        }, 1500);
      } else {
        showMsg(err.response?.data?.error || "Invalid email or password", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFinalVerify = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) {
      showMsg("Please enter 6-digit OTP", "error");
      return;
    }

    try {
      setLoading(true);
      const authData = await authService.verifyLoginOtp(email, otpString);
      
      await AsyncStorage.setItem('token', authData.token);
      await AsyncStorage.setItem('user', JSON.stringify(authData.user));
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
      
      showMsg("Login successful!", "success");
      setTimeout(() => {
        redirectAfterAuth(navigation, authData.user);
      }, 1000);
    } catch (err) {
      showMsg(err.response?.data?.error || "Verification failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (timer > 270) return; // Wait at least 30s
    try {
      setLoading(true);
      const res = await authService.resendOtp(email, 'login');
      setTimer(300);
      showMsg(res.message || "New OTP sent", "success");
    } catch (_err) {
      showMsg("Failed to resend OTP", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      const platform = Platform.OS;
      
      if (platform === 'web') {
        const redirectUri = `${window.location.origin}/auth/success`;
        await authService.googleLogin(redirectUri);
      } else {
        const mobileConfig = GOOGLE_WEB_CLIENT_ID
          ? { clientId: GOOGLE_WEB_CLIENT_ID, expoProxyUrl: null }
          : await authService.getGoogleMobileConfig();
        const googleClientId = mobileConfig.clientId;

        if (!googleClientId) {
          showMsg("Google mobile login is missing a client ID", "error");
          return;
        }

        const googleRedirectUri = getExpoAuthProxyUrl(AuthSession, mobileConfig.expoProxyUrl);

        if (!googleRedirectUri) {
          showMsg("Expo auth proxy is not available. Sign in to Expo or set EXPO_PUBLIC_EXPO_AUTH_PROXY_URL.", "error");
          return;
        }

        const returnUrl = getNativeRedirectUri(AuthSession);
        const nonce = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const googleParams = new URLSearchParams({
          client_id: googleClientId,
          redirect_uri: googleRedirectUri,
          response_type: 'id_token',
          scope: 'openid profile email',
          nonce,
          prompt: 'select_account',
        });
        const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${googleParams.toString()}`;
        const proxyUrl = `${googleRedirectUri}/start?${new URLSearchParams({
          authUrl: googleAuthUrl,
          returnUrl,
        }).toString()}`;
        
        const result = await WebBrowser.openAuthSessionAsync(proxyUrl, returnUrl);
        
        if (result.type === 'success' && result.url) {
          const idToken = result.params?.id_token || getParamFromUrl(result.url, 'id_token');
          
          if (idToken) {
            const authData = await authService.googleMobileLogin(idToken);
            const token = authData.token || authData.data?.token;
            const user = authData.user || authData.data?.user;

            if (authData.success === false || !token || !user) {
              showMsg(authData.error || "Invalid response from server", "error");
              return;
            }

            await AsyncStorage.setItem('token', token);
            await AsyncStorage.setItem('user', JSON.stringify(user));
            apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            
            showMsg("Login successful!", "success");
            setTimeout(() => {
              redirectAfterAuth(navigation, user);
            }, 1000);
          } else {
            showMsg("Google did not return an identity token", "error");
          }
        } else if (result.type === 'cancel' || result.type === 'dismiss') {
          showMsg("Google login cancelled", "default");
        }
      }
    } catch (err) {
      console.error(err);
      showMsg(err.response?.data?.error || "Google login failed", "error");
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
              {(showEmailLogin || otpSent) && (
                <TouchableOpacity 
                  onPress={() => {
                    if (otpSent) setOtpSent(false);
                    else setShowEmailLogin(false);
                  }} 
                  className="absolute top-6 left-6 p-2 bg-gray-50 rounded-full z-10"
                >
                  <ChevronLeft size={20} color={COLORS.dark} />
                </TouchableOpacity>
              )}

              <MotiView className="items-center mb-7">
                <LinearGradient colors={[COLORS.primary, COLORS.secondary]} className="w-16 h-16 items-center justify-center rounded-[20px] mb-4">
                  <Text className="text-white text-xl font-bold">TK</Text>
                </LinearGradient>
                <Text className="text-2xl font-bold text-dark text-center">
                  {otpSent ? "Verify Code" : (showEmailLogin ? "Welcome Back" : "Sign In")}
                </Text>
                <Text className="text-gray-500 mt-1 text-center font-medium">
                  {otpSent ? `Enter the 6-digit code sent to\n${email}` : "One secure login for every role"}
                </Text>
              </MotiView>

              {!showEmailLogin ? (
                <View>
                  <AnimatedButton 
                    title="Continue with Google" 
                    onPress={handleGoogleLogin} 
                    variant="outline" 
                    icon={<Globe size={20} color={COLORS.dark} />} 
                    style="mb-4" 
                  />
                  <AnimatedButton 
                    title="Sign in with Email" 
                    onPress={() => setShowEmailLogin(true)} 
                    variant="primary" 
                    icon={<Mail size={20} color={COLORS.white} />} 
                  />
                  <TouchableOpacity className="mt-6 items-center" onPress={() => navigation.navigate('Register')}>
                    <Text className="text-gray-500 text-sm">{"Don't have an account? "}<Text className="text-primary font-bold">Register free</Text></Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  {!otpSent ? (
                    <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <View className="mb-4">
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

                      <View className="mb-4">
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
                        <TouchableOpacity 
                          className="items-end mt-2 mr-1"
                          onPress={() => navigation.navigate('ForgotPassword')}
                        >
                          <Text className="text-primary font-bold text-xs">Forgot Password?</Text>
                        </TouchableOpacity>
                      </View>

                      <AnimatedButton 
                        title={loading ? "Verifying..." : "Sign In & Get OTP"} 
                        onPress={handleInitialLogin} 
                        variant="primary" 
                        disabled={loading}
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
                        title={loading ? "Verifying..." : "Verify & Login"} 
                        onPress={handleFinalVerify} 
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

export default LoginScreen;
