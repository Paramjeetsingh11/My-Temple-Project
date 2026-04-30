import React from 'react';
import { View, Text, SafeAreaView, Platform, Pressable, ScrollView } from 'react-native';
import { Settings, LogOut, ChevronRight, User, BookOpen, Heart, Shield, Award } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { DEMO_USER, BOOKINGS } from '../data/mockData';

const StatBox = ({ label, value }) => (
  <View className="flex-1 items-center">
    <Text className="text-white text-xl font-bold">{value}</Text>
    <Text className="text-white/60 text-xs mt-0.5 font-medium">{label}</Text>
  </View>
);

const Divider = () => <View className="w-px h-8 bg-white/20" />;

const ProfileScreen = ({ navigation }) => {
  const menuItems = [
    { icon: <BookOpen size={20} color={COLORS.primary} />, title: 'My Bookings',      count: `${BOOKINGS.length}`,   bg: 'bg-orange-50' },
    { icon: <Heart    size={20} color="#EF4444"          />, title: 'Donation History', count: '₹4,301',               bg: 'bg-red-50'    },
    { icon: <User     size={20} color="#3B82F6"          />, title: 'Profile Settings', count: null,                   bg: 'bg-blue-50'   },
    { icon: <Shield   size={20} color="#059669"          />, title: 'Privacy & Security',count: null,                  bg: 'bg-green-50'  },
  ];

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
            android_ripple={{ color: 'rgba(0,0,0,0.08)', borderless: true }}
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
            <MotiView
              from={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 14, stiffness: 140, delay: 150 }}
              className="w-24 h-24 rounded-full items-center justify-center border-4 mb-4"
              style={{
                borderColor: 'rgba(255,122,0,0.5)',
                backgroundColor: COLORS.primary,
                shadowColor: COLORS.primary,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.4,
                shadowRadius: 16,
                elevation: 8,
              }}
            >
              <Text className="text-white text-4xl font-bold">
                {DEMO_USER.avatar}
              </Text>
            </MotiView>

            <Text className="text-white text-2xl font-bold">{DEMO_USER.name}</Text>
            <Text className="text-gray-400 text-sm mt-0.5">{DEMO_USER.email}</Text>

            {/* Gold badge */}
            <View className="flex-row items-center bg-white/10 px-4 py-2 rounded-full mt-4 border border-white/15">
              <Award size={15} color={COLORS.secondary} />
              <Text className="text-white font-bold ml-2 text-sm">{DEMO_USER.tier}</Text>
            </View>

            {/* Stats */}
            <View className="flex-row w-full mt-6 pt-6 border-t border-white/10">
              {DEMO_USER.stats.map((stat, i) => (
                <React.Fragment key={stat.label}>
                  <StatBox label={stat.label} value={stat.value} />
                  {i < DEMO_USER.stats.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </View>
          </LinearGradient>
        </MotiView>

        {/* Menu items */}
        <View className="mb-8">
          {menuItems.map((item, index) => (
            <MotiView
              key={item.title}
              from={{ opacity: 0, translateX: -20 }}
              animate={{ opacity: 1, translateX: 0 }}
              transition={{ delay: 60 * index, type: 'timing', duration: 380 }}
            >
              <Pressable
                android_ripple={{ color: 'rgba(0,0,0,0.05)' }}
              >
                {({ pressed }) => (
                  <MotiView
                    animate={{ scale: pressed ? 0.98 : 1 }}
                    transition={{ type: 'spring', damping: 20 }}
                    className="flex-row justify-between items-center py-4 border-b border-gray-50"
                  >
                    <View className="flex-row items-center flex-1">
                      <View
                        className={`w-12 h-12 ${item.bg} rounded-2xl items-center justify-center`}
                      >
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
                  </MotiView>
                )}
              </Pressable>
            </MotiView>
          ))}
        </View>

        {/* Log Out */}
        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 380, delay: 320 }}
        >
          <Pressable
            onPress={() => navigation.replace('Login')}
            android_ripple={{ color: 'rgba(239,68,68,0.12)' }}
            className="flex-row items-center justify-center py-5 bg-red-50 rounded-3xl mb-10 border border-red-100"
          >
            {({ pressed }) => (
              <MotiView
                animate={{ scale: pressed ? 0.96 : 1 }}
                transition={{ type: 'spring', damping: 18 }}
                className="flex-row items-center"
              >
                <LogOut size={20} color="#EF4444" />
                <Text className="text-red-500 font-bold text-base ml-3">Log Out</Text>
              </MotiView>
            )}
          </Pressable>
        </MotiView>
      </ScrollView>
    </SafeAreaView>
  );
};

export default ProfileScreen;
