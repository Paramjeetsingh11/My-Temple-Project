import React from 'react';
import { Platform, View, Text, ScrollView, SafeAreaView, Pressable, Dimensions } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { ChevronLeft, Share2, MapPin, Clock, Calendar, Heart, Navigation, Star } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { MotiView } from 'moti';

const TempleDetailScreen = ({ route, navigation }) => {
  const { temple } = route.params;
  const { width } = Dimensions.get('window');

  return (
    <View className="flex-1 bg-white">
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="relative">
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {(temple.images || [temple.image]).map((image) => (
              <ExpoImage
                key={image}
                source={{ uri: image }}
                style={{ width, height: 430 }}
                contentFit="cover"
              />
            ))}
          </ScrollView>
          <LinearGradient
            colors={['rgba(0,0,0,0.04)', 'rgba(0,0,0,0.62)']}
            className="absolute inset-0"
          />
          
          {/* Header Buttons */}
          <SafeAreaView className="absolute top-0 left-0 right-0">
            <View className="flex-row justify-between px-6 py-4">
              <Pressable 
                onPress={() => navigation.goBack()}
                className="bg-white/90 p-3 rounded-full"
              >
                <ChevronLeft size={24} color={COLORS.dark} />
              </Pressable>
              <View className="flex-row">
                <Pressable className="bg-white/90 p-3 rounded-full mr-3">
                  <Share2 size={24} color={COLORS.dark} />
                </Pressable>
                <Pressable className="bg-white/90 p-3 rounded-full">
                  <Heart size={24} color={COLORS.dark} />
                </Pressable>
              </View>
            </View>
          </SafeAreaView>

          <View className="absolute bottom-8 left-6 right-6">
            <View className="bg-white/20 self-start px-3 py-2 rounded-full mb-3">
              <Text className="text-white font-bold text-xs">{temple.tag}</Text>
            </View>
            <Text className="text-white text-4xl font-bold">{temple.name}</Text>
            <View className="flex-row items-center mt-2">
              <MapPin size={17} color={COLORS.white} />
              <Text className="text-white/90 ml-2">{temple.location}</Text>
            </View>
          </View>
        </View>

        <View className="px-6 -mt-4 bg-white rounded-t-[32px] pt-8 pb-40">
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600 }}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center bg-orange-50 px-4 py-3 rounded-2xl">
                <Star size={18} color={COLORS.secondary} fill={COLORS.secondary} />
                <Text className="text-lg font-bold text-dark ml-2">{temple.rating}</Text>
                <Text className="text-gray-500 ml-1">rating</Text>
              </View>
              <View className="bg-gray-100 px-4 py-3 rounded-2xl">
                <Text className="text-dark font-bold">{temple.visitors}</Text>
                <Text className="text-gray-500 text-xs">annual visits</Text>
              </View>
            </View>

            <View className="flex-row mt-6">
              <View className="bg-gray-100 px-4 py-3 rounded-2xl flex-row items-center flex-1 mr-3">
                <Clock size={18} color={COLORS.secondary} />
                <View className="ml-3">
                  <Text className="text-xs text-gray-400">Timings</Text>
                  <Text className="text-sm font-bold text-dark">{temple.timings.split(' - ')[0]}</Text>
                </View>
              </View>
              <View className="bg-gray-100 px-4 py-3 rounded-2xl flex-row items-center flex-1">
                <Calendar size={18} color={COLORS.secondary} />
                <View className="ml-3">
                  <Text className="text-xs text-gray-400">Next Aarti</Text>
                  <Text className="text-sm font-bold text-dark">{temple.aarti.split(', ')[0]}</Text>
                </View>
              </View>
            </View>

            <Text className="text-2xl font-bold text-dark mt-8 mb-4">Temple Story</Text>
            <Text className="text-gray-500 text-lg leading-7">
              {temple.description}
            </Text>

            <Text className="text-2xl font-bold text-dark mt-8 mb-4">Aarti Schedule</Text>
            <View
              className="bg-orange-50 p-6 rounded-3xl border border-orange-100"
              style={Platform.OS === 'web' ? { boxShadow: '0 14px 35px rgba(255,122,0,0.10)' } : { elevation: 2 }}
            >
              {temple.aarti.split(', ').map((aarti, index) => (
                <View key={index} className="flex-row justify-between items-center mb-3 last:mb-0">
                  <Text className="text-lg text-dark font-medium">{index === 0 ? 'Morning' : index === 1 ? 'Afternoon' : 'Evening'} Aarti</Text>
                  <Text className="text-lg text-primary font-bold">{aarti}</Text>
                </View>
              ))}
            </View>
          </MotiView>
        </View>
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 bg-white/95 border-t border-gray-100 px-5 py-5">
        <View className="flex-row mb-3">
          <View className="flex-1 mr-3">
            <AnimatedButton 
              title="Book Stay" 
              onPress={() => navigation.navigate('StayBooking', { templeId: temple.id })}
            />
          </View>
          <View className="flex-1">
            <AnimatedButton 
              title="Donate" 
              variant="outline"
              onPress={() => navigation.navigate('Donation', { templeName: temple.name })}
              textStyle="text-primary"
            />
          </View>
        </View>
        <AnimatedButton 
          title="Get Directions" 
          variant="dark"
          icon={<Navigation size={20} color={COLORS.white} />}
          onPress={() => {}}
        />
      </View>
    </View>
  );
};

export default TempleDetailScreen;
