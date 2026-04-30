import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';

const AnimatedButton = ({ 
  title, 
  onPress, 
  variant = 'primary', 
  style,
  contentStyle,
  textStyle,
  colors,
  icon 
}) => {
  const isPrimary = variant === 'primary';
  const isDark = variant === 'dark';
  const gradientColors = colors || (isDark ? [COLORS.dark, '#3A3126'] : [COLORS.primary, COLORS.secondary]);
  
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <MotiView
          from={{ scale: 1 }}
          animate={{ scale: pressed ? 0.96 : 1 }}
          transition={{ type: 'spring', damping: 16 }}
          className={`rounded-2xl overflow-hidden ${style || ''}`}
          style={{
            shadowColor: isPrimary || isDark ? COLORS.primary : '#000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: Platform.OS === 'web' ? 0 : isPrimary || isDark ? 0.25 : 0.08,
            shadowRadius: 18,
            elevation: 4,
            ...(Platform.OS === 'web' ? { boxShadow: isPrimary || isDark ? '0 18px 35px rgba(255,122,0,0.24)' : '0 14px 28px rgba(26,26,26,0.08)' } : {}),
          }}
        >
          {isPrimary || isDark ? (
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              className={`flex-row items-center justify-center py-4 px-6 ${contentStyle || ''}`}
            >
              {icon && <View className="mr-2">{icon}</View>}
              <Text className={`text-lg font-bold text-white ${textStyle || ''}`}>{title}</Text>
            </LinearGradient>
          ) : (
            <View className={`flex-row items-center justify-center py-4 px-6 bg-white border border-gray-200 ${contentStyle || ''}`}>
              {icon && <View className="mr-2">{icon}</View>}
              <Text className={`text-lg font-bold text-dark ${textStyle || ''}`}>{title}</Text>
            </View>
          )}
        </MotiView>
      )}
    </Pressable>
  );
};

export default AnimatedButton;
