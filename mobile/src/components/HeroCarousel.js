import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, useWindowDimensions, Animated } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { MapPin, Sparkles } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { HERO_AUTOPLAY_MS } from '../config/demo';

const HeroCarousel = ({ slides }) => {
  const { width } = useWindowDimensions();
  const listRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!slides?.length) return undefined;
    const timer = setInterval(() => {
      const nextIndex = (activeIndex + 1) % slides.length;
      listRef.current?.scrollToIndex?.({ index: nextIndex, animated: true });
      setActiveIndex(nextIndex);
    }, HERO_AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [activeIndex, slides?.length]);

  const handleMomentumScrollEnd = (event) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    if (nextIndex !== activeIndex) setActiveIndex(nextIndex);
  };

  const renderItem = useCallback(({ item, index }) => {
    const isActive = index === activeIndex;

    // Parallax: translate image slightly opposite to scroll direction
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const translateX = scrollX.interpolate({
      inputRange,
      outputRange: [-width * 0.12, 0, width * 0.12],
      extrapolate: 'clamp',
    });

    return (
      <View style={{ width }}>
        <MotiView
          animate={{
            opacity: isActive ? 1 : 0.68,
            scale: isActive ? 1.05 : 0.97,
          }}
          transition={{ type: 'timing', duration: 700 }}
          className="mx-5 overflow-hidden rounded-[28px]"
          style={{
            shadowColor: '#FF7A00',
            shadowOffset: { width: 0, height: 18 },
            shadowOpacity: isActive ? 0.22 : 0.08,
            shadowRadius: 28,
            elevation: isActive ? 10 : 4,
          }}
        >
          <View style={{ overflow: 'hidden', borderRadius: 28 }}>
            <Animated.View style={{ transform: [{ translateX }] }}>
              <ExpoImage
                source={{ uri: item.image }}
                style={{ width: width - 40, height: 310 }}
                contentFit="cover"
                transition={400}
              />
            </Animated.View>
          </View>

          {/* Deep bottom gradient for readability */}
          <LinearGradient
            colors={[
              'transparent',
              'rgba(0,0,0,0.12)',
              'rgba(0,0,0,0.55)',
              'rgba(0,0,0,0.82)',
            ]}
            locations={[0, 0.35, 0.7, 1]}
            className="absolute inset-0 justify-end p-6"
            style={{ borderRadius: 28 }}
          >
            {/* Live badge */}
            <View
              className="flex-row items-center self-start px-3 py-1.5 rounded-full mb-3"
              style={{ backgroundColor: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)' }}
            >
              <Sparkles size={13} color="#fff" />
              <Text
                className="text-white font-bold text-xs ml-1.5"
                style={{ textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
              >
                Live pilgrimage inspiration
              </Text>
            </View>

            {/* Title */}
            <Text
              className="text-white text-[34px] font-bold leading-tight"
              style={{
                textShadowColor: 'rgba(0,0,0,0.6)',
                textShadowOffset: { width: 0, height: 2 },
                textShadowRadius: 8,
              }}
              numberOfLines={2}
            >
              {item.title}
            </Text>

            {/* Location */}
            <View className="flex-row items-center mt-2">
              <MapPin size={15} color="rgba(255,255,255,0.9)" />
              <Text
                className="text-white/90 ml-1.5 flex-1 text-sm"
                style={{ textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
                numberOfLines={1}
              >
                {item.subtitle}
              </Text>
            </View>
          </LinearGradient>
        </MotiView>
      </View>
    );
  }, [activeIndex, width, scrollX]);

  return (
    <View className="mt-2">
      {/* Top label row */}
      <View className="px-6 mb-4 flex-row items-center justify-between">
        <View className="flex-row items-center bg-orange-50 px-3 py-2 rounded-full">
          <Sparkles size={14} color={COLORS.primary} />
          <Text className="text-primary font-bold text-xs ml-1.5">Auto-sliding stories</Text>
        </View>
        <Text className="text-gray-400 text-xs font-semibold">Swipe for more →</Text>
      </View>

      <Animated.FlatList
        ref={listRef}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        decelerationRate="fast"
        snapToInterval={width}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true }
        )}
      />

      {/* Pagination dots */}
      <View className="flex-row items-center justify-center mt-5">
        {slides.map((slide, index) => (
          <MotiView
            key={slide.id}
            animate={{
              width: index === activeIndex ? 22 : 7,
              opacity: index === activeIndex ? 1 : 0.3,
              backgroundColor: index === activeIndex ? COLORS.primary : COLORS.secondary,
            }}
            transition={{ type: 'timing', duration: 280 }}
            style={{ height: 7, borderRadius: 4, marginHorizontal: 3 }}
          />
        ))}
      </View>
    </View>
  );
};

export default HeroCarousel;
