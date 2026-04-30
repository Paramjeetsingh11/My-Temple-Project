import React from 'react';
import { View, Text, SafeAreaView, ScrollView, Pressable } from 'react-native';
import { ChevronLeft, Info, ShieldCheck } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { STAYS } from '../data/mockData';
import RoomCard from '../components/RoomCard';
import { MotiView } from 'moti';

const StayBookingScreen = ({ route, navigation }) => {
  const { templeId } = route.params;
  const filteredStays = STAYS.filter((stay) => stay.templeId === templeId);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="px-6 flex-row items-center py-4">
        <Pressable onPress={() => navigation.goBack()} className="bg-gray-100 p-2 rounded-full">
          <ChevronLeft size={24} color={COLORS.dark} />
        </Pressable>
        <Text className="text-2xl font-bold text-dark ml-4">Premium Stays</Text>
      </View>

      <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
        <MotiView
          from={{ opacity: 0, translateY: 10 }}
          animate={{ opacity: 1, translateY: 0 }}
          className="bg-blue-50 p-4 rounded-2xl flex-row items-center mb-4 mt-2"
        >
          <Info size={20} color="#3B82F6" />
          <Text className="text-blue-700 ml-3 flex-1 text-sm">
            All rooms are managed by official temple trusts. Advance booking is mandatory for peak seasons.
          </Text>
        </MotiView>

        <View className="flex-row items-center bg-orange-50 border border-orange-100 p-4 rounded-2xl mb-6">
          <ShieldCheck size={20} color={COLORS.primary} />
          <Text className="text-primary ml-3 font-bold flex-1">Verified rooms, transparent prices, no platform fee.</Text>
        </View>

        {filteredStays.length > 0 ? (
          filteredStays.map((room, index) => (
            <RoomCard
              key={room.id}
              room={room}
              index={index}
              onBook={(selectedRoom) => {
                alert(`Booking ${selectedRoom.roomType} for ₹${selectedRoom.price}`);
              }}
            />
          ))
        ) : (
          <View className="items-center justify-center mt-20">
            <Text className="text-gray-500 text-lg">No stays found for this temple.</Text>
          </View>
        )}

        <View className="h-10" />
      </ScrollView>
    </SafeAreaView>
  );
};

export default StayBookingScreen;
