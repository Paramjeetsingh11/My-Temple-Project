import React, { memo, useState, useCallback } from 'react';
import { View, TextInput, Pressable, Platform } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { MotiView } from 'moti';

/**
 * SearchBar – Step 7 + Step 9 polish
 *  · Animated focus ring (scale + border color)
 *  · Clear button when text present
 *  · Consistent padding/border radius with design system
 *  · Memoized
 */
const SearchBar = memo(({
  placeholder = 'Search temples...',
  value,
  onChangeText,
  style,
}) => {
  const [focused, setFocused] = useState(false);

  const handleClear = useCallback(() => onChangeText?.(''), [onChangeText]);

  return (
    <MotiView
      animate={{
        scale: focused ? 1.015 : 1,
      }}
      transition={{ type: 'spring', damping: 18, stiffness: 220 }}
      className={`flex-row items-center rounded-2xl px-4 py-3.5 ${style || ''}`}
      style={{
        backgroundColor: focused ? '#FFFFFF' : '#F3F4F6',
        borderWidth: 1.5,
        borderColor: focused ? COLORS.primary : 'transparent',
        ...(Platform.OS === 'web'
          ? { boxShadow: focused ? '0 0 0 3px rgba(255,122,0,0.12)' : 'none' }
          : focused
          ? { shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 3 }
          : {}),
      }}
    >
      <Search size={20} color={focused ? COLORS.primary : COLORS.gray} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={COLORS.gray}
        className="flex-1 ml-3 text-base text-dark"
        returnKeyType="search"
        clearButtonMode="never"
      />
      {value ? (
        <Pressable onPress={handleClear} className="ml-2 p-1">
          <View className="w-5 h-5 rounded-full bg-gray-300 items-center justify-center">
            <X size={12} color="#fff" />
          </View>
        </Pressable>
      ) : null}
    </MotiView>
  );
});

SearchBar.displayName = 'SearchBar';
export default SearchBar;
