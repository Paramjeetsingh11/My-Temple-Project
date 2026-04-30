import React from 'react';
import { View, Text, Pressable, TextInput } from 'react-native';
import { Search } from 'lucide-react-native';
import { COLORS } from '../utils/theme';

export const SectionHeader = ({ title, onSeeAll, style }) => (
  <View className={`flex-row justify-between items-center mb-4 ${style}`}>
    <Text className="text-2xl font-bold text-dark">{title}</Text>
    {onSeeAll && (
      <Pressable onPress={onSeeAll}>
        <Text className="text-primary font-bold">See All</Text>
      </Pressable>
    )}
  </View>
);

export const SearchBar = ({ placeholder = "Search temples...", value, onChangeText, style }) => (
  <View 
    className={`flex-row items-center bg-gray-100 px-4 py-4 rounded-2xl ${style}`}
  >
    <Search size={20} color={COLORS.gray} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      className="flex-1 ml-3 text-lg text-dark"
      placeholderTextColor={COLORS.gray}
    />
  </View>
);
