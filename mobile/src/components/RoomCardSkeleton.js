import React, { memo } from 'react';
import { View } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';

/** Shared shimmer block – same pattern as TempleCardSkeleton */
const SkeletonBlock = ({ className, style }) => (
  <View
    className={`bg-gray-100 overflow-hidden ${className || ''}`}
    style={style}
  >
    <MotiView
      from={{ translateX: -260 }}
      animate={{ translateX: 380 }}
      transition={{
        type: 'timing',
        duration: 1100,
        loop: true,
        repeatReverse: false,
      }}
      style={{ position: 'absolute', top: 0, bottom: 0, width: 120 }}
    >
      <LinearGradient
        colors={[
          'rgba(255,255,255,0)',
          'rgba(255,255,255,0.85)',
          'rgba(255,255,255,0)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ flex: 1 }}
      />
    </MotiView>
  </View>
);

/**
 * RoomCardSkeleton – consistent sizing with real RoomCard
 */
const RoomCardSkeleton = memo(() => (
  <View
    className="bg-white rounded-3xl mb-6 overflow-hidden border border-gray-100"
    style={{ elevation: 2 }}
  >
    {/* Image */}
    <SkeletonBlock className="h-52 w-full" />

    {/* Trust badge overlay placeholder */}
    <View className="absolute top-4 left-4">
      <SkeletonBlock className="h-8 w-32 rounded-full" />
    </View>

    {/* Body */}
    <View className="p-5">
      <View className="flex-row justify-between items-start">
        <View className="flex-1 mr-4">
          <SkeletonBlock className="h-6 rounded-full" style={{ width: '75%' }} />
          <SkeletonBlock className="h-4 rounded-full mt-2" style={{ width: '55%' }} />
        </View>
        <SkeletonBlock className="h-10 w-24 rounded-full" />
      </View>

      {/* Amenities */}
      <View className="flex-row flex-wrap mt-4">
        <SkeletonBlock className="h-5 w-14 rounded-full mr-2 mb-2" />
        <SkeletonBlock className="h-5 w-10 rounded-full mr-2 mb-2" />
        <SkeletonBlock className="h-5 w-20 rounded-full mr-2 mb-2" />
        <SkeletonBlock className="h-5 w-16 rounded-full mb-2" />
      </View>

      {/* Book button */}
      <SkeletonBlock className="h-14 w-full rounded-2xl mt-4" />
    </View>
  </View>
));

RoomCardSkeleton.displayName = 'RoomCardSkeleton';
export default RoomCardSkeleton;
