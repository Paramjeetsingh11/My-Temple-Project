import React from 'react';
import { View, Text, SafeAreaView, ScrollView, Pressable, Platform } from 'react-native';
import { Settings, LogOut, ChevronRight, User, BookOpen, Heart, Shield, Award } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { MotiView } from 'moti';

const ProfileScreen = ({ navigation }) => {
  const menuItems = [
    { icon: <BookOpen size={20} color={COLORS.primary} />, title: 'My Bookings', count: '1' },
    { icon: <Heart size={20} color="#EF4444" />, title: 'Donation History', count: '₹2200' },
    { icon: <User size={20} color="#3B82F6" />, title: 'Profile Settings' },
    { icon: <Shield size={20} color="#059669" />, title: 'Privacy & Security' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
        <View className="flex-row justify-between items-center py-6">
          <View>
            <Text className="text-4xl font-bold text-dark">Profile</Text>
            <Text className="text-gray-500 mt-1">Your spiritual journey dashboard</Text>
          </View>
          <Pressable className="bg-gray-100 p-3 rounded-full">
            <Settings size={22} color={COLORS.dark} />
          </Pressable>
        </View>

        <MotiView
          from={{ opacity: 0, translateY: 24 }}
          animate={{ opacity: 1, translateY: 0 }}
          className="bg-dark p-8 rounded-[36px] items-center mb-8"
          style={Platform.OS === 'web' ? { boxShadow: '0 22px 55px rgba(26,26,26,0.18)' } : { elevation: 8 }}
        >
          <View className="w-24 h-24 bg-primary rounded-full items-center justify-center border-4 border-white/20 mb-4">
            <Text className="text-white text-4xl font-bold">D</Text>
          </View>
          <Text className="text-white text-2xl font-bold">Devotee</Text>
          <Text className="text-gray-400 text-lg">devotee@tirtha.in</Text>
          <View className="flex-row items-center bg-white/10 px-4 py-2 rounded-full mt-5">
            <Award size={16} color={COLORS.secondary} />
            <Text className="text-white font-bold ml-2">Gold Pilgrim Member</Text>
          </View>
        </MotiView>

        <View className="mb-8">
          {menuItems.map((item, index) => (
            <MotiView
              key={item.title}
              from={{ opacity: 0, translateX: -20 }}
              animate={{ opacity: 1, translateX: 0 }}
              transition={{ delay: 80 * index }}
            >
              <Pressable className="flex-row justify-between items-center py-5 border-b border-gray-50">
                <View className="flex-row items-center flex-1">
                  <View className="w-12 h-12 bg-gray-50 rounded-2xl items-center justify-center">{item.icon}</View>
                  <Text className="text-lg font-bold text-dark ml-4">{item.title}</Text>
                </View>
                <View className="flex-row items-center">
                  {item.count && (
                    <View className="bg-gray-100 px-3 py-1 rounded-full mr-3">
                      <Text className="text-dark font-bold">{item.count}</Text>
                    </View>
                  )}
                  <ChevronRight size={20} color={COLORS.gray} />
                </View>
              </Pressable>
            </MotiView>
          ))}
        </View>

        <Pressable onPress={() => navigation.replace('Login')} className="flex-row items-center justify-center py-5 bg-red-50 rounded-3xl mb-10">
          <LogOut size={20} color="#EF4444" />
          <Text className="text-red-500 font-bold text-lg ml-3">Log Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

export default ProfileScreen;
