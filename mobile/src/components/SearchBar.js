import React from 'react';
import { View, TextInput } from 'react-native';
import { Search } from 'lucide-react-native';
import { COLORS } from '../utils/theme';

const SearchBar = ({ placeholder = "Search temples...", value, onChangeText, style }) => (
  <View 
    className={`flex-row items-center bg-gray-100 px-4 py-4 rounded-2xl border border-gray-100 ${style || ''}`}
  >
    <Search size={20} color={COLORS.gray} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      className="flex-1 ml-3 text-base text-dark"
      placeholderTextColor={COLORS.gray}
    />
  </View>
);

export default SearchBar;
