import React from 'react';
import { Platform, View, Text, Pressable } from 'react-native';
import { MotiView } from 'moti';
import { Image as ExpoImage } from 'expo-image';
import { Star, MapPin, Users } from 'lucide-react-native';
import { COLORS } from '../utils/theme';

const TempleCard = ({ temple, onPress, horizontal = false, compact = false, index = 0 }) => {
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <MotiView
          from={{ opacity: 0, translateY: 24 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 520, delay: Math.min(index * 80, 320) }}
          className={`${horizontal ? 'w-72 mr-5' : 'w-full mb-5'} bg-white rounded-3xl overflow-hidden`}
          style={{
            transform: [{ scale: pressed ? 0.98 : 1 }],
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 14 },
            shadowOpacity: Platform.OS === 'web' ? 0 : 0.12,
            shadowRadius: 24,
            elevation: 6,
            ...(Platform.OS === 'web' ? { boxShadow: '0 20px 45px rgba(26,26,26,0.10)' } : {}),
          }}
        >
          <View className="relative">
            <ExpoImage
              source={{ uri: temple.image }}
              className={`${compact ? 'h-36' : horizontal ? 'h-44' : 'h-56'} w-full`}
              contentFit="cover"
              transition={500}
            />
            <View className="absolute top-3 left-3 bg-black/45 px-3 py-1 rounded-full">
              <Text className="text-white text-xs font-bold">{temple.tag}</Text>
            </View>
            <View className="absolute top-3 right-3 bg-white/95 px-2 py-1 rounded-full flex-row items-center">
              <Star size={14} color={COLORS.secondary} fill={COLORS.secondary} />
              <Text className="text-xs font-bold ml-1 text-dark">{temple.rating}</Text>
            </View>
          </View>
          
          <View className="p-5">
            <Text className={`${compact ? 'text-base' : 'text-xl'} font-bold text-dark`} numberOfLines={1}>
              {temple.name}
            </Text>
            <View className="flex-row items-center mt-2">
              <MapPin size={14} color={COLORS.gray} />
              <Text className="text-sm text-gray-500 ml-1" numberOfLines={1}>
                {temple.location}
              </Text>
            </View>
            {!compact && (
              <View className="flex-row items-center justify-between mt-4 pt-4 border-t border-gray-100">
                <View className="flex-row items-center">
                  <Users size={15} color={COLORS.secondary} />
                  <Text className="text-xs text-gray-500 ml-1">{temple.visitors} visits</Text>
                </View>
                <Text className="text-primary font-bold text-sm">Explore</Text>
              </View>
            )}
          </View>
        </MotiView>
      )}
    </Pressable>
  );
};

export default TempleCard;
