import React from 'react';
import { Platform, View, Text } from 'react-native';
import { MotiView } from 'moti';
import { Image as ExpoImage } from 'expo-image';
import { CheckCircle2, IndianRupee, Sparkles } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import AnimatedButton from './AnimatedButton';

const RoomCard = ({ room, onBook, index = 0 }) => {
  return (
    <MotiView
      from={{ opacity: 0, translateY: 24 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: 'timing', duration: 520, delay: index * 90 }}
      className="bg-white rounded-3xl mb-6 overflow-hidden border border-gray-100"
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: Platform.OS === 'web' ? 0 : 0.1,
        shadowRadius: 24,
        elevation: 3,
        ...(Platform.OS === 'web' ? { boxShadow: '0 20px 45px rgba(26,26,26,0.10)' } : {}),
      }}
    >
      <View className="relative">
        <ExpoImage
          source={{ uri: room.image }}
          className="h-52 w-full"
          contentFit="cover"
        />
        <View className="absolute top-4 left-4 flex-row items-center bg-white/95 px-3 py-2 rounded-full">
          <Sparkles size={15} color={COLORS.secondary} />
          <Text className="text-dark font-bold text-xs ml-1">Trust verified</Text>
        </View>
      </View>
      
      <View className="p-5">
        <View className="flex-row justify-between items-start">
          <View className="flex-1">
            <Text className="text-xl font-bold text-dark">{room.roomType}</Text>
            <Text className="text-gray-500 mt-1">{room.name}</Text>
          </View>
          <View className="flex-row items-center bg-orange-50 px-3 py-2 rounded-full">
            <IndianRupee size={16} color={COLORS.primary} />
            <Text className="text-lg font-bold text-primary ml-1">{room.price}</Text>
            <Text className="text-xs text-primary/60 ml-1">/night</Text>
          </View>
        </View>

        <View className="flex-row flex-wrap mt-4">
          {room.amenities.map((amenity, index) => (
            <View key={index} className="flex-row items-center mr-4 mb-2">
              <CheckCircle2 size={14} color={COLORS.secondary} />
              <Text className="text-sm text-gray-600 ml-1">{amenity}</Text>
            </View>
          ))}
        </View>

        <AnimatedButton
          title="Book Now"
          onPress={() => onBook(room)}
          variant="dark"
          style="mt-4"
        />
      </View>
    </MotiView>
  );
};

export default RoomCard;
