import React, { useEffect, useState } from 'react';
import { View, Text, SafeAreaView, ScrollView, Pressable, Platform, Alert } from 'react-native';
import { ChevronLeft, Info, CheckCircle2, Hotel } from 'lucide-react-native';
import { MotiView } from 'moti';
import { COLORS } from '../utils/theme';

import { LOADER_DELAY_MS } from '../config/demo';
import RoomCard from '../components/RoomCard';
import RoomCardSkeleton from '../components/RoomCardSkeleton';
import { bookingService, templeService } from '../api/services';

const StayBookingScreen = ({ route, navigation }) => {
  const temple = route.params?.temple || {
    id: route.params?.templeId,
    name: 'Temple Stay',
    certification: 'Temple Trust Certified',
  };
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState([]);

  useEffect(() => {
    loadRooms();
  }, [temple.id]);

  const loadRooms = async () => {
    try {
      const data = await templeService.getRooms(temple.id);
      setRooms(data);
    } catch (err) {
      console.error('Failed to load rooms', err);
    } finally {
      setLoading(false);
    }
  };


  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* Header */}
      <View
        className="px-6 flex-row items-center py-4 bg-white"
        style={
          Platform.OS === 'web'
            ? { boxShadow: '0 1px 0 rgba(0,0,0,0.05)' }
            : { borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }
        }
      >
        <Pressable
          onPress={() => navigation.goBack()}
          android_ripple={{ color: 'rgba(0,0,0,0.08)', borderless: true }}
          className="bg-gray-100 p-2 rounded-full"
        >
          {({ pressed }) => (
            <MotiView
              animate={{ scale: pressed ? 0.9 : 1 }}
              transition={{ type: 'spring', damping: 18 }}
            >
              <ChevronLeft size={24} color={COLORS.dark} />
            </MotiView>
          )}
        </Pressable>
        <View className="ml-4 flex-1">
          <Text className="text-2xl font-bold text-dark" style={{ letterSpacing: -0.4 }}>
            Premium Stays
          </Text>
          <Text className="text-gray-400 text-xs mt-0.5 font-medium">{temple.name}</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
        {/* Info banner */}
        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 380 }}
          className="bg-blue-50 p-4 rounded-2xl flex-row items-center mt-5 mb-3 border border-blue-100"
        >
          <Info size={20} color="#3B82F6" />
          <Text className="text-blue-700 ml-3 flex-1 text-sm leading-5">
            All rooms are managed by official temple trusts. Advance booking mandatory for peak seasons.
          </Text>
        </MotiView>

        {/* Trust badges */}
        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 380, delay: 80 }}
          className="flex-row flex-wrap mt-1 mb-5"
        >
          <View className="flex-row items-center bg-orange-50 px-3 py-2 rounded-full border border-orange-100 mr-2 mb-2">
            <CheckCircle2 size={12} color={COLORS.primary} />
            <Text className="text-primary ml-1.5 font-bold text-xs">Trusted stay providers</Text>
          </View>
          <View className="flex-row items-center bg-blue-50 px-3 py-2 rounded-full border border-blue-100 mb-2">
            <Hotel size={12} color="#3B82F6" />
            <Text className="text-blue-700 ml-1.5 font-bold text-xs">Verified Dharma Nivasi stays</Text>
          </View>
        </MotiView>

        {/* Rooms */}
        {loading ? (
          <>
            <RoomCardSkeleton />
            <RoomCardSkeleton />
          </>
        ) : rooms.length > 0 ? (
          rooms.map((room, index) => (
            <RoomCard
              key={room.id}

              room={room}
              index={index}
              onBook={async (selectedRoom) => {
                try {
                  const bookingDate = new Date().toISOString().split('T')[0];
                  // Pass room_id to the service
                  await bookingService.createBooking(temple.id || 1, bookingDate, selectedRoom.id);
                  
                  navigation.navigate('BookingConfirmation', {
                    temple,
                    room: selectedRoom,
                    bookingDate: new Date().toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    }),
                  });
                } catch (err) {
                  const errorMsg = err.response?.data?.error || "Booking failed. Please try again.";
                  Alert.alert("Booking Error", errorMsg);
                }
              }}
            />
          ))
        ) : (
          <MotiView
            from={{ opacity: 0, translateY: 14 }}
            animate={{ opacity: 1, translateY: 0 }}
            className="bg-gray-50 rounded-3xl p-8 mt-4 items-center border border-gray-100"
          >
            <Text className="text-4xl mb-4">🏛️</Text>
            <Text className="text-dark font-bold text-xl text-center">
              Premium rooms coming soon
            </Text>
            <Text className="text-gray-400 mt-2 text-center text-sm leading-5">
              We&apos;re curating exclusive stay options for this temple.
            </Text>
          </MotiView>
        )}

        <View className="h-16" />
      </ScrollView>
    </SafeAreaView>
  );
};

export default StayBookingScreen;
