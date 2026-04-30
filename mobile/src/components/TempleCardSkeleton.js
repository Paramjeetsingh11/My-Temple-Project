import React, { memo } from 'react';
import { View } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * SkeletonBlock – Step 6: shimmer wave animation using Moti
 * The shimmer moves left→right across the block, looping infinitely.
 * Width is wider (240px) for a smooth, full-coverage sweep.
 */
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
 * TempleCardSkeleton – consistent sizing with real TempleCard
 */
const TempleCardSkeleton = memo(({ horizontal = false, compact = false }) => (
  <View
    className={`${horizontal ? 'w-72 mr-5' : 'w-full mb-5'} bg-white rounded-3xl overflow-hidden`}
    style={{ elevation: 2 }}
  >
    {/* Image placeholder */}
    <SkeletonBlock
      className={`w-full ${compact ? 'h-40' : horizontal ? 'h-44' : 'h-56'}`}
    />

    {/* Content */}
    <View className="p-5">
      {/* Title */}
      <SkeletonBlock className="h-5 rounded-full" style={{ width: '70%' }} />
      {/* Location */}
      <SkeletonBlock className="h-3.5 rounded-full mt-3" style={{ width: '45%' }} />

      {/* Badges row */}
      <View className="flex-row mt-4">
        <SkeletonBlock className="h-8 w-24 rounded-full mr-2" />
        <SkeletonBlock className="h-8 w-24 rounded-full mr-2" />
        {!compact && <SkeletonBlock className="h-8 w-20 rounded-full" />}
      </View>

      {/* Footer bar (non-compact only) */}
      {!compact && (
        <View className="flex-row items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <SkeletonBlock className="h-3.5 w-24 rounded-full" />
          <SkeletonBlock className="h-3.5 w-14 rounded-full" />
        </View>
      )}
    </View>
  </View>
));

TempleCardSkeleton.displayName = 'TempleCardSkeleton';
export default TempleCardSkeleton;
