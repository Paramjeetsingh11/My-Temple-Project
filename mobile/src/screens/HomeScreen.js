import React from 'react';
import { Platform, View, Text, ScrollView, SafeAreaView, FlatList, Pressable } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Bell, User, MapPin, Sparkles, CalendarDays, HeartHandshake, Hotel, Sun } from 'lucide-react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { COLORS } from '../utils/theme';
import { TEMPLES } from '../data/mockData';
import TempleCard from '../components/TempleCard';
import SectionHeader from '../components/SectionHeader';
import SearchBar from '../components/SearchBar';

const HomeScreen = ({ navigation }) => {
  const quickActions = [
    { title: 'Book Stay', icon: Hotel, color: '#F97316' },
    { title: 'Donation', icon: HeartHandshake, color: '#C9A227' },
    { title: 'Aarti', icon: Sun, color: '#0F766E' },
    { title: 'Events', icon: CalendarDays, color: '#7C3AED' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="px-6 flex-row justify-between items-center py-4">
        <View>
          <Text className="text-gray-500 text-lg">Namaste,</Text>
          <Text className="text-2xl font-bold text-dark">Devotee</Text>
        </View>
        <View className="flex-row">
          <MotiView
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="bg-gray-100 p-3 rounded-full mr-3"
          >
            <Bell size={24} color={COLORS.dark} />
          </MotiView>
          <MotiView
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="bg-primary p-3 rounded-full"
          >
            <User size={24} color={COLORS.white} />
          </MotiView>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
        <MotiView
          from={{ opacity: 0, translateY: 26 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 650 }}
          className="mx-6 mt-2 rounded-[32px] overflow-hidden"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 18 },
            shadowOpacity: Platform.OS === 'web' ? 0 : 0.16,
            shadowRadius: 26,
            elevation: 8,
            ...(Platform.OS === 'web' ? { boxShadow: '0 22px 60px rgba(26,26,26,0.16)' } : {}),
          }}
        >
          <ExpoImage
            source={{ uri: 'https://images.unsplash.com/photo-1561361058-c24cecae35ca?q=80&w=1400&auto=format&fit=crop' }}
            className="h-72 w-full"
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.76)']}
            className="absolute inset-0 justify-end p-6"
          >
            <View className="flex-row items-center bg-white/20 self-start px-3 py-2 rounded-full mb-4">
              <Sparkles size={15} color={COLORS.white} />
              <Text className="text-white font-bold ml-2 text-xs">Curated pilgrimage journeys</Text>
            </View>
            <Text className="text-white text-4xl font-bold leading-tight">Discover Divine Temples</Text>
            <View className="flex-row items-center mt-3">
              <MapPin size={16} color={COLORS.white} />
              <Text className="text-white/90 ml-2">Handpicked stays, darshan and donations</Text>
            </View>
          </LinearGradient>
        </MotiView>

        <View className="px-6 mt-7">
          <SearchBar placeholder="Search by temple, city or ritual..." />
        </View>

        {/* Featured Temples */}
        <View className="mt-8">
          <SectionHeader 
            title="Featured Temples" 
            subtitle="Investor-demo ready discovery cards"
            onSeeAll={() => navigation.navigate('Explore')} 
            style="px-6"
          />
          <FlatList
            data={TEMPLES}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingLeft: 24, paddingRight: 8 }}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <TempleCard 
                temple={item} 
                horizontal 
                index={index}
                onPress={() => navigation.navigate('TempleDetail', { temple: item })}
              />
            )}
          />
        </View>

        {/* Categories / Quick Actions */}
        <View className="mt-10 px-6">
          <SectionHeader title="Quick Actions" />
          <View className="flex-row justify-between">
            {quickActions.map((item, index) => {
              const Icon = item.icon;
              return (
              <MotiView
                key={item.title}
                from={{ opacity: 0, translateY: 18 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 100 * index, type: 'timing', duration: 420 }}
                className="items-center"
              >
                <View className="w-16 h-16 bg-white rounded-2xl items-center justify-center mb-2 border border-gray-100"
                  style={Platform.OS === 'web' ? { boxShadow: '0 12px 28px rgba(26,26,26,0.08)' } : { elevation: 3 }}>
                  <Icon size={24} color={item.color} />
                </View>
                <Text className="text-sm font-bold text-gray-600">{item.title}</Text>
              </MotiView>
            )})}
          </View>
        </View>

        <View className="mt-10 px-6">
          <SectionHeader title="Popular Temples" subtitle="Most visited sacred destinations" />
          {TEMPLES.slice(0, 3).map((temple, index) => (
            <TempleCard 
              key={temple.id} 
              temple={temple} 
              index={index}
              onPress={() => navigation.navigate('TempleDetail', { temple })}
            />
          ))}
        </View>

        <View className="mt-4 px-6 pb-10">
          <SectionHeader title="Nearby Temples" subtitle="Close to your current pilgrimage route" />
          {TEMPLES.slice(3).map((temple, index) => (
            <Pressable
              key={temple.id}
              onPress={() => navigation.navigate('TempleDetail', { temple })}
              className="flex-row items-center bg-orange-50 rounded-3xl p-3 mb-4"
            >
              <ExpoImage source={{ uri: temple.image }} className="w-20 h-20 rounded-2xl" contentFit="cover" />
              <View className="flex-1 ml-4">
                <Text className="text-lg font-bold text-dark">{temple.name}</Text>
                <Text className="text-gray-500 mt-1">{temple.location}</Text>
              </View>
              <Text className="text-primary font-bold">{temple.distance}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default HomeScreen;
