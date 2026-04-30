import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { COLORS } from '../utils/theme';

const SectionHeader = ({ title, subtitle, onSeeAll, actionLabel = 'See All', style }) => (
  <View className={`flex-row justify-between items-center mb-4 ${style}`}>
    <View className="flex-1 pr-4">
      <Text className="text-2xl font-bold text-dark">{title}</Text>
      {subtitle && <Text className="text-gray-500 mt-1">{subtitle}</Text>}
    </View>
    {onSeeAll && (
      <Pressable onPress={onSeeAll} className="flex-row items-center bg-orange-50 px-3 py-2 rounded-full">
        <Text className="text-primary font-bold">{actionLabel}</Text>
        <ChevronRight size={16} color={COLORS.primary} />
      </Pressable>
    )}
  </View>
);

export default SectionHeader;
