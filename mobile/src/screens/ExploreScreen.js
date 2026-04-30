import React, { useState } from 'react';
import { View, Text, SafeAreaView, FlatList, Pressable } from 'react-native';
import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { TEMPLES } from '../data/mockData';
import TempleCard from '../components/TempleCard';
import SearchBar from '../components/SearchBar';
import { MotiView } from 'moti';

const ExploreScreen = ({ navigation }) => {
  const [isGrid, setIsGrid] = useState(true);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="px-6 py-4">
        <Text className="text-4xl font-bold text-dark mb-2">Explore Temples</Text>
        <Text className="text-gray-500 mb-6">Search, compare and shortlist sacred destinations.</Text>
        
        <View className="flex-row items-center mb-6">
          <View className="flex-1 mr-3">
            <SearchBar />
          </View>
          <Pressable className="bg-dark p-4 rounded-2xl">
            <SlidersHorizontal size={24} color={COLORS.white} />
          </Pressable>
        </View>

        <View className="flex-row justify-between items-center mb-6">
          <Text className="text-gray-500 font-bold">{TEMPLES.length} premium temples</Text>
          <View className="flex-row bg-gray-100 p-1 rounded-xl">
            <Pressable 
              onPress={() => setIsGrid(true)}
              className={`p-2 rounded-lg ${isGrid ? 'bg-white shadow-sm' : ''}`}
            >
              <LayoutGrid size={20} color={isGrid ? COLORS.primary : COLORS.gray} />
            </Pressable>
            <Pressable 
              onPress={() => setIsGrid(false)}
              className={`p-2 rounded-lg ${!isGrid ? 'bg-white shadow-sm' : ''}`}
            >
              <List size={20} color={!isGrid ? COLORS.primary : COLORS.gray} />
            </Pressable>
          </View>
        </View>

        <FlatList
          data={TEMPLES}
          key={isGrid ? 'grid' : 'list'}
          numColumns={isGrid ? 2 : 1}
          showsVerticalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 100 }}
          renderItem={({ item, index }) => (
            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 100 }}
              style={{ flex: 1, padding: isGrid ? 6 : 0 }}
            >
              <TempleCard 
                temple={item} 
                compact={isGrid}
                index={index}
                onPress={() => navigation.navigate('TempleDetail', { temple: item })}
              />
            </MotiView>
          )}
        />
      </View>
    </SafeAreaView>
  );
};

export default ExploreScreen;
