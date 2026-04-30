import React, { memo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { MotiView } from 'moti';
import { COLORS } from '../utils/theme';

/**
 * SectionHeader – Step 9 polish
 *  · Fade + slide mount animation
 *  · "See All" pill with chevron
 *  · Consistent typography hierarchy
 *  · Memoized
 */
const SectionHeader = memo(({
  title,
  subtitle,
  onSeeAll,
  actionLabel = 'See All',
  style,
}) => (
  <MotiView
    from={{ opacity: 0, translateY: 10 }}
    animate={{ opacity: 1, translateY: 0 }}
    transition={{ type: 'timing', duration: 380 }}
    className={`flex-row justify-between items-center mb-5 ${style || ''}`}
  >
    <View className="flex-1 pr-4">
      <Text
        className="text-2xl font-bold text-dark"
        style={{ letterSpacing: -0.4 }}
        numberOfLines={1}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text className="text-gray-400 text-sm mt-0.5 font-medium" numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>

    {onSeeAll ? (
      <Pressable
        onPress={onSeeAll}
        android_ripple={{ color: 'rgba(255,122,0,0.12)', borderless: true }}
      >
        {({ pressed }) => (
          <MotiView
            animate={{ scale: pressed ? 0.93 : 1 }}
            transition={{ type: 'spring', damping: 18, stiffness: 260 }}
            className="flex-row items-center bg-orange-50 px-3 py-2 rounded-full border border-orange-100"
          >
            <Text className="text-primary font-bold text-sm">{actionLabel}</Text>
            <ChevronRight size={15} color={COLORS.primary} />
          </MotiView>
        )}
      </Pressable>
    ) : null}
  </MotiView>
));

SectionHeader.displayName = 'SectionHeader';
export default SectionHeader;
