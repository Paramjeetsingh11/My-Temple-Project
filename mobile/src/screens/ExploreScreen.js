import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, SafeAreaView, FlatList, Pressable } from 'react-native';
import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react-native';
import { MotiView } from 'moti';
import { COLORS } from '../utils/theme';
import { templeService, authService } from '../api/services';
import apiClient from '../api/client';
import { LOADER_DELAY_MS } from '../config/demo';
import TempleCard from '../components/TempleCard';
import TempleCardSkeleton from '../components/TempleCardSkeleton';
import SearchBar from '../components/SearchBar';

const ExploreScreen = ({ navigation }) => {
  const [isGrid, setIsGrid] = useState(true);
  const [query, setQuery]   = useState('');
  const [loading, setLoading] = useState(true);
  const [temples, setTemples] = useState([]);

  useEffect(() => {
    async function init() {
      try {
        // Auto-login for MVP to get token
        const authData = await authService.login('user@example.com', 'user123');
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;
        
        const data = await templeService.getTemples();
        setTemples(data);
      } catch (error) {
        console.error("Failed to fetch temples:", error);
      } finally {
        setTimeout(() => setLoading(false), LOADER_DELAY_MS);
      }
    }
    init();
  }, []);

  const filteredTemples = temples.filter((temple) => {
    const search = query.trim().toLowerCase();
    if (!search) return true;
    return (
      temple.name.toLowerCase().includes(search) ||
      temple.location.toLowerCase().includes(search)
    );
  });

  const keyExtractor = useCallback((item) => item.id, []);

  const renderItem = useCallback(
    ({ item, index }) => (
      <MotiView
        from={{ opacity: 0, translateY: 16 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ delay: index * 40, type: 'timing', duration: 250 }}
        style={{ flex: 1, paddingHorizontal: isGrid ? 0 : 24 }}
      >
        {loading ? (
          <TempleCardSkeleton horizontal={!isGrid} compact={isGrid} />
        ) : (
          <TempleCard
            temple={item}
            compact={isGrid}
            index={index}
            onPress={() => navigation.navigate('TempleDetail', { temple: item })}
          />
        )}
      </MotiView>
    ),
    [isGrid, loading, navigation]
  );

  const ListHeader = (
    <View className="px-6 pt-5 pb-2">
      {/* Title */}
      <MotiView
        from={{ opacity: 0, translateY: 14 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: 'timing', duration: 380 }}
      >
        <Text className="text-4xl font-bold text-dark" style={{ letterSpacing: -0.8 }}>
          Explore Temples
        </Text>
        <Text className="text-gray-500 mt-1.5 mb-5 text-base">
          Search, compare and shortlist sacred destinations.
        </Text>
      </MotiView>

      {/* Search + filter */}
      <View className="flex-row items-center mb-5">
        <View className="flex-1 mr-3">
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search temple, city or ritual..."
          />
        </View>
        <Pressable
          className="bg-dark p-4 rounded-2xl"
          android_ripple={{ color: 'rgba(255,255,255,0.15)' }}
        >
          {({ pressed }) => (
            <MotiView
              animate={{ scale: pressed ? 0.9 : 1 }}
              transition={{ type: 'spring', damping: 18, stiffness: 240 }}
            >
              <SlidersHorizontal size={22} color={COLORS.white} />
            </MotiView>
          )}
        </Pressable>
      </View>

      {/* Categories */}
      <View className="mb-5">
        <FlatList 
          horizontal
          showsHorizontalScrollIndicator={false}
          data={['All', 'Shiva', 'Vishnu', 'Shakti', 'Jyotirlinga']}
          renderItem={({item}) => (
            <Pressable 
              onPress={() => setQuery(item === 'All' ? '' : item)}
              className={`mr-3 px-6 py-2.5 rounded-full border ${query === item ? 'bg-primary border-primary' : 'bg-white border-gray-200'}`}
            >
              <Text className={`font-bold ${query === item ? 'text-white' : 'text-gray-500'}`}>{item}</Text>
            </Pressable>
          )}
          keyExtractor={item => item}
        />
      </View>

      {/* Count + view toggle */}
      <View className="flex-row justify-between items-center mb-5">
        <View className="flex-row items-center">
          <View className="w-2 h-2 rounded-full bg-primary mr-2" />
          <Text className="text-gray-500 font-semibold text-sm">
            {filteredTemples.length} premium temples
          </Text>
        </View>
        <View className="flex-row bg-gray-100 p-1 rounded-xl">
          <Pressable
            onPress={() => setIsGrid(true)}
            className={`p-2.5 rounded-xl ${isGrid ? 'bg-white' : ''}`}
            style={isGrid ? { elevation: 2 } : {}}
          >
            <LayoutGrid size={19} color={isGrid ? COLORS.primary : COLORS.gray} />
          </Pressable>
          <Pressable
            onPress={() => setIsGrid(false)}
            className={`p-2.5 rounded-xl ${!isGrid ? 'bg-white' : ''}`}
            style={!isGrid ? { elevation: 2 } : {}}
          >
            <List size={19} color={!isGrid ? COLORS.primary : COLORS.gray} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-white">
      <FlatList
        data={
          loading
            ? Array.from({ length: isGrid ? 6 : 4 }, (_, i) => ({ id: `s-${i}` }))
            : filteredTemples
        }
        key={isGrid ? 'grid' : 'list'}
        numColumns={isGrid ? 2 : 1}
        showsVerticalScrollIndicator={false}
        keyExtractor={keyExtractor}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={{ paddingBottom: 110 }}
        columnWrapperStyle={isGrid ? { paddingHorizontal: 24, gap: 12 } : undefined}
        renderItem={renderItem}
        removeClippedSubviews
        maxToRenderPerBatch={8}
        windowSize={10}
        initialNumToRender={6}
        ListEmptyComponent={
          !loading ? (
            <View className="px-6 py-12 items-center">
              <Text className="text-gray-400 text-4xl mb-4">🔍</Text>
              <Text className="text-dark font-bold text-xl text-center">
                No results found
              </Text>
              <Text className="text-gray-500 mt-2 text-center">
                Try searching for a city or a temple name.
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
};

export default ExploreScreen;
