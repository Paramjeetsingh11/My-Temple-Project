import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {
  ChevronLeft,
  ShieldCheck,
  IndianRupee,
  CheckCircle2,
  Users,
  BadgeCheck,
  X,
} from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { donationService } from '../api/services';

const TRUST_ITEMS = [
  { icon: ShieldCheck, title: 'Secure payments', subtitle: 'Bank-grade encrypted checkout', color: '#059669' },
  { icon: BadgeCheck, title: 'Verified temple trust', subtitle: 'Official verified account', color: COLORS.primary },
  { icon: Users, title: 'Trusted by thousands', subtitle: 'Community-backed platform', color: '#7C3AED' },
];

const DonationScreen = ({ route, navigation }) => {
  const temple = route.params?.temple || {
    name: route.params?.templeName || 'Temple Donation',
    certification: 'Temple Trust Certified',
  };
  const [amount, setAmount] = useState('501');
  const [successOpen, setSuccessOpen] = useState(false);
  const quickAmounts = ['101', '501', '1100', '5100'];

  const [loading, setLoading] = useState(false);

  const handleDonate = useCallback(async () => {
    try {
      setLoading(true);
      // 1. Create Order
      const order = await donationService.createOrder(parseInt(amount, 10));
      console.log("Order created:", order);

      // 2. Simulate Razorpay Success (in real app, this would be the Razorpay SDK)
      // Since we are in a mock/test environment as requested:
      setTimeout(async () => {
        try {
          await donationService.createDonation(temple.id || 1, parseInt(amount, 10), order.id);
          setSuccessOpen(true);
          setLoading(false);
        } catch (err) {
          console.error("Donation capture failed:", err);
          setLoading(false);
        }
      }, 1500);

    } catch (err) {
      console.error("Donation failed:", err);
      setLoading(false);
      // In a real app, show error toast
    }
  }, [temple.id, amount]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        {/* Header */}
        <View className="px-6 flex-row items-center py-4 border-b border-gray-50">
          <Pressable
            onPress={() => navigation.goBack()}
            className="bg-gray-100 p-2 rounded-full"
          >
            <ChevronLeft size={24} color={COLORS.dark} />
          </Pressable>
          <View className="ml-4 flex-1">
            <Text className="text-2xl font-bold text-dark" style={{ letterSpacing: -0.4 }}>
              Temple Donation
            </Text>
            <Text className="text-gray-500 text-xs mt-0.5">{temple.name}</Text>
          </View>
        </View>

        <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
          {/* Temple banner */}
          <MotiView
            from={{ opacity: 0, translateY: 18 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 450 }}
            className="items-center mb-6"
          >
            <LinearGradient
              colors={[COLORS.primary, COLORS.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              className="px-6 py-3 rounded-full mb-4"
            >
              <Text className="text-white font-bold text-lg">{temple.name}</Text>
            </LinearGradient>
            <Text className="text-gray-500 text-center text-base px-4 leading-6">
              Your contribution supports temple upkeep, annadanam, pilgrim facilities and heritage conservation.
            </Text>
          </MotiView>

          {/* ── Trust badges ── */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 460, delay: 80 }}
          >
            <Text className="text-gray-400 font-bold text-xs mb-4 uppercase tracking-widest">
              Why Trust Us
            </Text>
            <View className="mb-2">
              {TRUST_ITEMS.map((item, i) => {
                const Icon = item.icon;
                return (
                  <MotiView
                    key={item.title}
                    from={{ opacity: 0, translateX: -16 }}
                    animate={{ opacity: 1, translateX: 0 }}
                    transition={{ type: 'timing', duration: 400, delay: 120 + i * 70 }}
                    className="flex-row items-center bg-white border border-gray-100 rounded-3xl p-4 mb-3"
                    style={
                      Platform.OS === 'web'
                        ? { boxShadow: '0 6px 20px rgba(0,0,0,0.05)' }
                        : { elevation: 2 }
                    }
                  >
                    <View
                      className="w-12 h-12 rounded-2xl items-center justify-center"
                      style={{ backgroundColor: `${item.color}18` }}
                    >
                      <Icon size={20} color={item.color} />
                    </View>
                    <View className="ml-4 flex-1">
                      <Text className="text-dark font-bold text-base">{item.title}</Text>
                      <Text className="text-gray-500 text-sm mt-0.5">{item.subtitle}</Text>
                    </View>
                  </MotiView>
                );
              })}
            </View>
          </MotiView>

          {/* ── Divider ── */}
          <View className="flex-row items-center my-5">
            <View className="flex-1 h-px bg-gray-100" />
            <View className="mx-3 px-3 py-1 bg-orange-50 rounded-full">
              <Text className="text-primary text-xs font-bold">Make Offering</Text>
            </View>
            <View className="flex-1 h-px bg-gray-100" />
          </View>

          {/* Quick amounts */}
          <MotiView
            from={{ opacity: 0, translateY: 14 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 420, delay: 200 }}
            className="mb-6"
          >
            <Text className="text-gray-400 font-bold mb-4 uppercase tracking-widest text-xs">
              Quick Offering
            </Text>
            <View className="flex-row flex-wrap">
              {quickAmounts.map((amt) => (
                <Pressable
                  key={amt}
                  onPress={() => {
                    setAmount(amt);
                    setSuccessOpen(false);
                  }}
                  className={`mr-3 mb-3 px-5 py-3 rounded-2xl border-2 ${
                    amount === amt ? 'bg-primary border-primary' : 'bg-white border-gray-200'
                  }`}
                  style={
                    amount === amt
                      ? { shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 }
                      : {}
                  }
                >
                  <Text className={`text-lg font-bold ${amount === amt ? 'text-white' : 'text-dark'}`}>
                    ₹{amt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </MotiView>

          {/* Custom amount */}
          <MotiView
            from={{ opacity: 0, translateY: 14 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 420, delay: 280 }}
            className="mb-6"
          >
            <Text className="text-gray-400 font-bold mb-4 uppercase tracking-widest text-xs">
              Custom Amount
            </Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-200 px-6 py-4 rounded-3xl">
              <IndianRupee size={24} color={COLORS.dark} />
              <TextInput
                value={amount}
                onChangeText={(value) => {
                  setAmount(value);
                  setSuccessOpen(false);
                }}
                keyboardType="numeric"
                className="flex-1 ml-4 text-3xl font-bold text-dark"
                placeholder="Enter amount"
                placeholderTextColor={COLORS.gray}
              />
            </View>
          </MotiView>

          {/* Receipt note */}
          <View className="flex-row items-center bg-green-50 p-4 rounded-2xl mb-6 border border-green-100">
            <ShieldCheck size={20} color="#059669" />
            <Text className="text-green-700 ml-3 font-medium flex-1 text-sm">
              Official trust receipt generated instantly in the payment flow.
            </Text>
          </View>

          <AnimatedButton
            title={`Donate ₹${amount || '0'}`}
            onPress={handleDonate}
            contentStyle="py-5"
          />
          <View className="h-16" />
        </ScrollView>

        {/* ── Success modal ── */}
        {successOpen && (
          <View className="absolute inset-0 bg-black/60 items-center justify-center px-6">
            <MotiView
              from={{ opacity: 0, scale: 0.72, translateY: 28 }}
              animate={{ opacity: 1, scale: 1, translateY: 0 }}
              transition={{ type: 'spring', damping: 16, stiffness: 130 }}
              className="w-full bg-white rounded-[36px] overflow-hidden"
              style={
                Platform.OS === 'web'
                  ? { boxShadow: '0 32px 80px rgba(0,0,0,0.3)' }
                  : { elevation: 14 }
              }
            >
              <LinearGradient colors={['#FFF7ED', '#FFFFFF']} className="p-6">
                {/* Close */}
                <Pressable
                  className="absolute right-5 top-5 bg-gray-100 rounded-full p-2 z-10"
                  onPress={() => setSuccessOpen(false)}
                >
                  <X size={18} color={COLORS.dark} />
                </Pressable>

                {/* Success icon */}
                <MotiView
                  from={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', damping: 12, stiffness: 150, delay: 80 }}
                  className="items-center mb-5"
                >
                  <LinearGradient
                    colors={['#DCFCE7', '#BBF7D0']}
                    className="w-24 h-24 rounded-full items-center justify-center mb-4"
                    style={{ shadowColor: '#059669', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 18, elevation: 8 }}
                  >
                    <CheckCircle2 size={54} color="#059669" />
                  </LinearGradient>
                  <Text
                    className="text-3xl font-bold text-dark text-center"
                    style={{ letterSpacing: -0.5 }}
                  >
                    Donation Successful!
                  </Text>
                  <Text className="text-gray-500 mt-2 text-center leading-6">
                    May your generosity bring blessings.
                  </Text>
                </MotiView>

                {/* Details card */}
                <MotiView
                  from={{ opacity: 0, translateY: 16 }}
                  animate={{ opacity: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 380, delay: 240 }}
                  className="bg-white rounded-3xl p-4 border border-gray-100 mb-5"
                  style={Platform.OS === 'web' ? { boxShadow: '0 8px 24px rgba(0,0,0,0.07)' } : { elevation: 3 }}
                >
                  <View className="flex-row items-center justify-between py-3 border-b border-gray-100">
                    <Text className="text-gray-500">Amount Donated</Text>
                    <Text className="text-primary font-bold text-xl">{`₹${amount}`}</Text>
                  </View>
                  <View className="flex-row items-center justify-between pt-3">
                    <Text className="text-gray-500">Temple</Text>
                    <Text
                      className="text-dark font-bold text-right flex-1 ml-4"
                      numberOfLines={1}
                    >
                      {temple.name}
                    </Text>
                  </View>
                </MotiView>

                {/* Actions */}
                <MotiView
                  from={{ opacity: 0, translateY: 12 }}
                  animate={{ opacity: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 360, delay: 360 }}
                  className="flex-row"
                >
                  <View className="flex-1 mr-3">
                    <AnimatedButton 
                      title="Continue" 
                      onPress={() => {
                        setSuccessOpen(false);
                        navigation.navigate('MainTabs', { screen: 'Home' });
                      }} 
                    />
                  </View>
                  <View className="flex-1">
                    <AnimatedButton
                      title="View Hist"
                      variant="outline"
                      onPress={() => {
                        setSuccessOpen(false);
                        navigation.navigate('MainTabs', { screen: 'Bookings' }); // Should go to activity/donations if exists
                      }}
                    />
                  </View>
                </MotiView>
              </LinearGradient>
            </MotiView>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default DonationScreen;
