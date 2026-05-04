import React, { useState, useEffect } from 'react';
import { View, Text, SafeAreaView, Platform, Pressable, ScrollView, TextInput, Modal, Alert } from 'react-native';
import { Settings, LogOut, ChevronRight, User, BookOpen, Heart, Shield, Award, X } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { authService, bookingService, donationService } from '../api/services';
import AnimatedButton from '../components/AnimatedButton';
import apiClient from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const StatBox = ({ label, value }) => (
  <View className="flex-1 items-center">
    <Text className="text-white text-xl font-bold">{value}</Text>
    <Text className="text-white/60 text-xs mt-0.5 font-medium">{label}</Text>
  </View>
);

const Divider = () => <View className="w-px h-8 bg-white/20" />;

const ProfileScreen = ({ navigation }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({ bookings: 0, donations: '₹0' });
  const [loading, setLoading] = useState(true);

  const loadProfileData = async () => {
    try {
      setLoading(true);
      const [userData, bookings, donations] = await Promise.all([
        authService.getMe(),
        bookingService.getBookings(),
        donationService.getDonations()
      ]);
      setUser(userData);
      
    const totalDonated = donations.reduce((sum, d) => sum + parseFloat(d.amount), 0);
    setStats({
      bookings: bookings.length,
      donations: `₹${totalDonated}`,
      points: Math.floor(totalDonated / 10)
    });
  } catch (err) {

      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const handleUpdate = async () => {
    try {
      setLoading(true);
      await apiClient.put(`/users/${user.id}`, { name: user.name, email: user.email });
      setIsEditing(false);
      Alert.alert("Success", "Profile updated successfully!");
      loadProfileData();
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to update profile.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    apiClient.defaults.headers.common['Authorization'] = '';
    navigation.replace('Login');
  };

  const menuItems = [
    { icon: <BookOpen size={20} color={COLORS.primary} />, title: 'My Bookings',      count: `${stats.bookings}`,   bg: 'bg-orange-50', onPress: () => navigation.navigate('MainTabs', { screen: 'Bookings' }) },
    { icon: <Heart    size={20} color="#EF4444"          />, title: 'Donation History', count: stats.donations,       bg: 'bg-red-50',    onPress: () => navigation.navigate('MainTabs', { screen: 'Bookings' }) },
    { icon: <User     size={20} color="#3B82F6"          />, title: 'Profile Settings', count: null,                   bg: 'bg-blue-50',   onPress: () => setIsEditing(true) },
    { icon: <Shield   size={20} color="#059669"          />, title: 'Privacy & Security',count: null,                  bg: 'bg-green-50',  onPress: () => Alert.alert("Security", "Your connection is secured with 256-bit encryption.") },

  ];

  if (!user) return <SafeAreaView className="flex-1 items-center justify-center bg-white"><Text>Loading profile...</Text></SafeAreaView>;

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="flex-row justify-between items-center py-6">
          <View>
            <Text className="text-4xl font-bold text-dark" style={{ letterSpacing: -0.8 }}>
              Profile
            </Text>
            <Text className="text-gray-400 mt-1 text-sm font-medium">
              Your spiritual journey dashboard
            </Text>
          </View>
          <Pressable
            className="bg-gray-100 p-3 rounded-full"
            onPress={() => setIsEditing(true)}
          >
            <Settings size={22} color={COLORS.dark} />
          </Pressable>
        </View>

        {/* Profile card */}
        <MotiView
          from={{ opacity: 0, translateY: 24 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 520 }}
          className="rounded-[36px] overflow-hidden mb-8"
          style={
            Platform.OS === 'web'
              ? { boxShadow: '0 22px 55px rgba(26,26,26,0.18)' }
              : { elevation: 10 }
          }
        >
          <LinearGradient
            colors={[COLORS.dark, '#2E2720']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="p-8 items-center"
          >
            {/* Avatar */}
            <View
              className="w-24 h-24 rounded-full items-center justify-center border-4 mb-4"
              style={{ borderColor: 'rgba(255,122,0,0.5)', backgroundColor: COLORS.primary }}
            >
              <Text className="text-white text-4xl font-bold">{user.name[0]}</Text>
            </View>

            <Text className="text-white text-2xl font-bold">{user.name}</Text>
            <Text className="text-gray-400 text-sm mt-0.5">{user.email}</Text>

            <View className="flex-row items-center bg-white/10 px-4 py-2 rounded-full mt-4 border border-white/15">
              <Award size={15} color={COLORS.secondary} />
              <Text className="text-white font-bold ml-2 text-sm">{user.role === 'admin' ? 'Super Admin' : 'Devotee'}</Text>
            </View>

            {/* Stats */}
            <View className="flex-row w-full mt-6 pt-6 border-t border-white/10">
              <StatBox label="Bookings" value={stats.bookings} />
              <Divider />
              <StatBox label="Donations" value={stats.donations} />
              <Divider />
              <StatBox label="Points" value={stats.points || 0} />
            </View>

          </LinearGradient>
        </MotiView>

        {/* Menu items */}
        <View className="mb-8">
          {menuItems.map((item, index) => (
            <Pressable key={item.title} onPress={item.onPress}>
              <View className="flex-row justify-between items-center py-4 border-b border-gray-50">
                <View className="flex-row items-center flex-1">
                  <View className={`w-12 h-12 ${item.bg} rounded-2xl items-center justify-center`}>
                    {item.icon}
                  </View>
                  <Text className="text-base font-bold text-dark ml-4">{item.title}</Text>
                </View>
                <View className="flex-row items-center">
                  {item.count && (
                    <View className="bg-gray-100 px-3 py-1 rounded-full mr-3">
                      <Text className="text-dark font-bold text-sm">{item.count}</Text>
                    </View>
                  )}
                  <ChevronRight size={20} color={COLORS.gray} />
                </View>
              </View>
            </Pressable>
          ))}
        </View>

        <AnimatedButton
          title="Log Out"
          variant="outline"
          onPress={handleLogout}
        />
        <View className="h-10" />
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={isEditing} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-[40px] p-8">
            <View className="flex-row justify-between items-center mb-6">
              <Text className="text-2xl font-bold text-dark">Edit Profile</Text>
              <Pressable onPress={() => setIsEditing(false)} className="p-2 bg-gray-100 rounded-full">
                <X size={20} color={COLORS.dark} />
              </Pressable>
            </View>

            <View className="space-y-4">
              <View>
                <Text className="text-gray-500 font-bold mb-2 ml-1">Full Name</Text>
                <TextInput 
                  value={user.name} 
                  onChangeText={(t) => setUser({...user, name: t})}
                  className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-dark font-medium"
                />
              </View>
              <View>
                <Text className="text-gray-500 font-bold mb-2 ml-1">Email Address</Text>
                <TextInput 
                  value={user.email} 
                  onChangeText={(t) => setUser({...user, email: t})}
                  className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-dark font-medium"
                />
              </View>
            </View>

            <View className="mt-8">
              <AnimatedButton title={loading ? "Saving..." : "Save Changes"} onPress={handleUpdate} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default ProfileScreen;
