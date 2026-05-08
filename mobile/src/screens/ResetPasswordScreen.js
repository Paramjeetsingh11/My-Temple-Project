import React, { useState } from 'react';
import { View, Text, SafeAreaView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { Lock, ChevronLeft, ArrowRight } from 'lucide-react-native';
import { Snackbar } from 'react-native-paper';

const ResetPasswordScreen = ({ navigation }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ visible: false, message: '', type: 'default' });

  const handleReset = async () => {
    if (!password || !confirmPassword) {
      setSnackbar({ visible: true, message: 'Please fill in all fields', type: 'error' });
      return;
    }
    if (password !== confirmPassword) {
      setSnackbar({ visible: true, message: 'Passwords do not match', type: 'error' });
      return;
    }
    setLoading(true);
    // Simulate API call
    setTimeout(() => {
      setLoading(false);
      setSnackbar({ visible: true, message: 'Password reset successful!', type: 'success' });
      setTimeout(() => navigation.navigate('Login'), 2000);
    }, 1500);
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <LinearGradient colors={['#FFFFFF', '#FFF7ED', '#FBF6E3']} className="flex-1 px-6 justify-center">
        <MotiView from={{ opacity: 0, translateY: 20 }} animate={{ opacity: 1, translateY: 0 }} className="bg-white rounded-[32px] p-8 shadow-lg">
          <TouchableOpacity onPress={() => navigation.goBack()} className="mb-6">
            <ChevronLeft size={24} color={COLORS.dark} />
          </TouchableOpacity>
          
          <Text className="text-2xl font-bold text-dark mb-2">Reset Password</Text>
          <Text className="text-gray-500 mb-8">Enter your new password below.</Text>
          
          <View className="mb-4">
            <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">New Password</Text>
            <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
              <Lock size={18} color={COLORS.gray} />
              <TextInput value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry className="flex-1 p-4 text-dark font-medium" />
            </View>
          </View>

          <View className="mb-8">
            <Text className="text-gray-500 font-bold mb-2 ml-1 text-xs uppercase tracking-widest">Confirm Password</Text>
            <View className="flex-row items-center bg-gray-50 rounded-2xl px-4 border border-gray-100">
              <Lock size={18} color={COLORS.gray} />
              <TextInput value={confirmPassword} onChangeText={setConfirmPassword} placeholder="••••••••" secureTextEntry className="flex-1 p-4 text-dark font-medium" />
            </View>
          </View>

          <AnimatedButton title={loading ? "Resetting..." : "Update Password"} onPress={handleReset} variant="primary" icon={<ArrowRight size={20} color="white" />} />
        </MotiView>
      </LinearGradient>
      
      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        duration={3000}
        style={{ backgroundColor: snackbar.type === 'error' ? '#EF4444' : '#10B981' }}
      >
        {snackbar.message}
      </Snackbar>
    </SafeAreaView>
  );
};

export default ResetPasswordScreen;
