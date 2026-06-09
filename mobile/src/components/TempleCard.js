import React, { memo, useState, useCallback } from 'react';
import { Platform, View, Text, Pressable } from 'react-native';
import { MotiView } from 'moti';
import { Image as ExpoImage } from 'expo-image';
import { Star, MapPin, Users, Flame, Clock3, ChevronRight, BadgeCheck } from 'lucide-react-native';
import { COLORS } from '../utils/theme';

const TempleCard = memo(({ temple, onPress, horizontal = false, compact = false, index = 0 }) => {
  const [hovered, setHovered] = useState(false);

  const handleHoverIn  = useCallback(() => setHovered(true),  []);
  const handleHoverOut = useCallback(() => setHovered(false), []);

  const badgeData = [
    {
      icon: Flame,
      label: `${temple.visitorsToday ?? 124} today`,
      tone: 'bg-orange-50',
      textTone: 'text-orange-700',
      iconColor: COLORS.primary,
    },
    {
      icon: Clock3,
      label: `Aarti in ${temple.aartiStartsIn ?? 15}m`,
      tone: 'bg-emerald-50',
      textTone: 'text-emerald-700',
      iconColor: '#059669',
    },
    {
      icon: MapPin,
      label: `${temple.distanceAway ?? '2.3 km'}`,
      tone: 'bg-sky-50',
      textTone: 'text-sky-700',
      iconColor: '#0EA5E9',
    },
  ];

  const badgesToShow = compact ? badgeData.slice(0, 2) : badgeData;
  const isVerifiedTemple = temple.verified_temple || temple.verification_status === 'VERIFIED';
  const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1544011501-a992d975a239?q=80&w=800&auto=format&fit=crop';
  const imageUrl = temple.image || FALLBACK_IMAGE;

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      android_ripple={{ color: 'rgba(255, 122, 0, 0.10)' }}
    >
      {({ pressed }) => (
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{
            opacity: 1,
            translateY: 0,
            scale: pressed ? 0.95 : hovered ? 1.018 : 1,
          }}
          transition={{
            opacity:     { type: 'timing', duration: 480, delay: Math.min(index * 75, 300) },
            translateY:  { type: 'timing', duration: 480, delay: Math.min(index * 75, 300) },
            scale:       { type: 'spring', damping: 20, stiffness: 240, mass: 0.8 },
          }}
          className={`${horizontal ? 'w-72 mr-5' : 'w-full mb-5'} bg-white rounded-3xl overflow-hidden`}
          style={{
            shadowColor: hovered ? COLORS.primary : '#000',
            shadowOffset: { width: 0, height: hovered ? 18 : 12 },
            shadowOpacity: Platform.OS === 'web' ? 0 : hovered ? 0.16 : 0.1,
            shadowRadius: hovered ? 28 : 20,
            elevation: hovered ? 8 : 5,
            ...(Platform.OS === 'web'
              ? { boxShadow: hovered ? '0 22px 48px rgba(255,122,0,0.14)' : '0 14px 36px rgba(26,26,26,0.09)' }
              : {}),
          }}
        >
          {/* Image */}
          <View className="relative">
            <ExpoImage
              source={{ uri: imageUrl }}
              className={`${compact ? 'h-40' : horizontal ? 'h-44' : 'h-56'} w-full`}
              contentFit="cover"
              transition={{ duration: 500, effect: 'cross-dissolve' }}
              cachePolicy="memory-disk"
            />
            {/* Tag */}
            <View className="absolute top-3 left-3 bg-black/45 px-3 py-1 rounded-full">
              <Text className="text-white text-xs font-bold">{temple.tag || 'Temple'}</Text>
            </View>
            {/* Rating */}
            <View className="absolute top-3 right-3 bg-white/96 px-2.5 py-1.5 rounded-full flex-row items-center">
              <Star size={13} color={COLORS.secondary} fill={COLORS.secondary} />
              <Text className="text-xs font-bold ml-1 text-dark">{temple.rating || '4.8'}</Text>
            </View>
          </View>

          {/* Body */}
          <View className="p-5">
            <Text
              className={`${compact ? 'text-base' : 'text-xl'} font-bold text-dark`}
              numberOfLines={1}
              style={{ letterSpacing: -0.3 }}
            >
              {temple.name}
            </Text>
            <View className="flex-row items-center mt-1.5">
              <MapPin size={13} color={COLORS.gray} />
              <Text className="text-sm text-gray-500 ml-1 flex-1" numberOfLines={1}>
                {temple.location}
              </Text>
            </View>
            {isVerifiedTemple && (
              <View className="flex-row items-center self-start mt-2 px-2.5 py-1 rounded-full bg-emerald-50">
                <BadgeCheck size={12} color="#059669" />
                <Text className="text-xs font-bold ml-1 text-emerald-700">Verified Temple</Text>
              </View>
            )}

            {/* Live badges */}
            <View className="flex-row flex-wrap mt-3">
              {badgesToShow.map((badge) => {
                const Icon = badge.icon;
                return (
                  <View
                    key={badge.label}
                    className={`flex-row items-center px-2.5 py-1.5 rounded-full mr-2 mb-2 ${badge.tone}`}
                  >
                    <Icon size={11} color={badge.iconColor} />
                    <Text className={`text-xs font-semibold ml-1 ${badge.textTone}`} numberOfLines={1}>
                      {badge.label}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Footer */}
            {!compact && (
              <View className="flex-row items-center justify-between mt-2 pt-3 border-t border-gray-100">
                <View className="flex-row items-center">
                  <Users size={14} color={COLORS.secondary} />
                  <Text className="text-xs text-gray-500 ml-1">{temple.visitors || '1.2M'} visits/yr</Text>
                </View>
                <View className="flex-row items-center">
                  <Text className="text-primary font-bold text-sm">Explore</Text>
                  <ChevronRight size={14} color={COLORS.primary} />
                </View>
              </View>
            )}
          </View>
        </MotiView>
      )}
    </Pressable>
  );
});

TempleCard.displayName = 'TempleCard';
export default TempleCard;
