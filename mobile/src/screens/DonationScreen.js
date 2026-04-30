import React, { useState } from 'react';
import { View, Text, SafeAreaView, Pressable, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { ChevronLeft, ShieldCheck, IndianRupee, CheckCircle2 } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { MotiView } from 'moti';

const DonationScreen = ({ route, navigation }) => {
  const { templeName } = route.params;
  const [amount, setAmount] = useState('501');
  const [success, setSuccess] = useState(false);
  const quickAmounts = ['101', '501', '1100'];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <View className="px-6 flex-row items-center py-4">
          <Pressable onPress={() => navigation.goBack()} className="bg-gray-100 p-2 rounded-full">
            <ChevronLeft size={24} color={COLORS.dark} />
          </Pressable>
          <Text className="text-2xl font-bold text-dark ml-4">Temple Donation</Text>
        </View>

        <View className="flex-1 px-6 pt-6">
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            className="items-center mb-10"
          >
            <View className="bg-orange-50 px-6 py-3 rounded-full mb-4">
              <Text className="text-primary font-bold text-lg">{templeName}</Text>
            </View>
            <Text className="text-gray-500 text-center text-lg px-6">
              Your contribution supports temple upkeep, annadanam, pilgrim facilities and heritage conservation.
            </Text>
          </MotiView>

          <View className="mb-8">
            <Text className="text-gray-400 font-bold mb-4 uppercase tracking-widest">Quick Offering</Text>
            <View className="flex-row flex-wrap">
              {quickAmounts.map((amt) => (
                <Pressable
                  key={amt}
                  onPress={() => {
                    setAmount(amt);
                    setSuccess(false);
                  }}
                  className={`mr-3 mb-4 px-6 py-3 rounded-2xl border-2 ${
                    amount === amt ? 'bg-primary border-primary' : 'bg-white border-gray-100'
                  }`}
                >
                  <Text className={`text-lg font-bold ${amount === amt ? 'text-white' : 'text-dark'}`}>₹{amt}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="mb-10">
            <Text className="text-gray-400 font-bold mb-4 uppercase tracking-widest">Custom Amount</Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-100 px-6 py-5 rounded-3xl">
              <IndianRupee size={24} color={COLORS.dark} />
              <TextInput
                value={amount}
                onChangeText={(value) => {
                  setAmount(value);
                  setSuccess(false);
                }}
                keyboardType="numeric"
                className="flex-1 ml-4 text-3xl font-bold text-dark"
                placeholder="Enter amount"
              />
            </View>
          </View>

          <View className="flex-row items-center bg-green-50 p-4 rounded-2xl mb-8">
            <ShieldCheck size={20} color="#059669" />
            <Text className="text-green-700 ml-3 font-medium flex-1">
              Official trust receipt will be generated instantly in the final payment flow.
            </Text>
          </View>

          <AnimatedButton title={`Donate ₹${amount || '0'}`} onPress={() => setSuccess(true)} contentStyle="py-5" />

          {success && (
            <MotiView
              from={{ opacity: 0, scale: 0.9, translateY: 16 }}
              animate={{ opacity: 1, scale: 1, translateY: 0 }}
              className="mt-6 bg-green-50 border border-green-100 p-5 rounded-3xl flex-row items-center"
            >
              <CheckCircle2 size={24} color="#059669" />
              <View className="ml-3 flex-1">
                <Text className="text-green-700 font-bold text-lg">Donation pledged</Text>
                <Text className="text-green-700/80">Demo receipt generated for {templeName}.</Text>
              </View>
            </MotiView>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default DonationScreen;
