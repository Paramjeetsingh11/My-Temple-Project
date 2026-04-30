import React, { useState, useCallback, memo } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';

/**
 * AnimatedButton – Step 5 micro-interactions
 *  · Scale: 1 → 0.95 on press (spring, instant feel)
 *  · Slight scale-up on hover (web)
 *  · Ripple on Android via android_ripple
 *  · Shadow lifts slightly on hover
 */
const AnimatedButton = memo(({
  title,
  onPress,
  variant = 'primary',
  style,
  contentStyle,
  textStyle,
  colors,
  icon,
  disabled = false,
}) => {
  const [hovered, setHovered] = useState(false);

  const isPrimary = variant === 'primary';
  const isDark    = variant === 'dark';

  const gradientColors =
    colors ||
    (isDark
      ? [COLORS.dark, '#3A3126']
      : [COLORS.primary, COLORS.secondary]);

  const shadowStyle = isPrimary || isDark
    ? {
        shadowColor: isPrimary ? COLORS.primary : COLORS.dark,
        shadowOffset: { width: 0, height: hovered ? 14 : 8 },
        shadowOpacity: hovered ? 0.32 : 0.22,
        shadowRadius: hovered ? 22 : 16,
        elevation: hovered ? 7 : 4,
      }
    : {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
        elevation: 2,
      };

  const webShadow =
    Platform.OS === 'web'
      ? {
          boxShadow: isPrimary || isDark
            ? hovered
              ? '0 20px 40px rgba(255,122,0,0.30)'
              : '0 12px 28px rgba(255,122,0,0.20)'
            : '0 8px 20px rgba(26,26,26,0.08)',
        }
      : {};

  const handleHoverIn  = useCallback(() => setHovered(true),  []);
  const handleHoverOut = useCallback(() => setHovered(false), []);

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      android_ripple={{ color: 'rgba(255,122,0,0.18)', borderless: false }}
      disabled={disabled}
    >
      {({ pressed }) => (
        <MotiView
          animate={{
            scale: pressed ? 0.95 : hovered ? 1.018 : 1,
            opacity: disabled ? 0.5 : 1,
          }}
          transition={{ type: 'spring', damping: 20, stiffness: 240, mass: 0.8 }}
          className={`rounded-2xl overflow-hidden ${style || ''}`}
          style={{ ...shadowStyle, ...webShadow }}
        >
          {isPrimary || isDark ? (
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              className={`flex-row items-center justify-center py-4 px-6 ${contentStyle || ''}`}
            >
              {icon && <View className="mr-2">{icon}</View>}
              <Text className={`text-base font-bold text-white tracking-wide ${textStyle || ''}`}>
                {title}
              </Text>
            </LinearGradient>
          ) : (
            <View
              className={`flex-row items-center justify-center py-4 px-6 bg-white border-2 border-gray-200 ${contentStyle || ''}`}
            >
              {icon && <View className="mr-2">{icon}</View>}
              <Text className={`text-base font-bold text-dark tracking-wide ${textStyle || ''}`}>
                {title}
              </Text>
            </View>
          )}
        </MotiView>
      )}
    </Pressable>
  );
});

AnimatedButton.displayName = 'AnimatedButton';
export default AnimatedButton;
