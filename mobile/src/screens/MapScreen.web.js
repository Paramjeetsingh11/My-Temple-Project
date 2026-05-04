import React, { useEffect, useState } from 'react';
import { View, Text, SafeAreaView, Pressable, Dimensions } from 'react-native';
import { ChevronLeft, Navigation, MapPin, ExternalLink } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { templeService } from '../api/services';
import { MotiView } from 'moti';

const MapScreenWeb = ({ navigation }) => {
  const [temples, setTemples] = useState([]);

  useEffect(() => {
    loadTemples();
  }, []);

  const loadTemples = async () => {
    try {
      const data = await templeService.getTemples();
      setTemples(data);
    } catch (err) {
      console.error('Failed to load temples', err);
    }
  };

  return (
    <View className="flex-1 bg-white items-center justify-center p-6">
      <MotiView 
        from={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-orange-50 p-10 rounded-[40px] border border-orange-100 items-center shadow-2xl"
      >
        <View className="bg-primary/10 p-6 rounded-full mb-6">
            <MapPin size={48} color={COLORS.primary} />
        </View>
        <Text className="text-2xl font-bold text-dark text-center">Sacred Maps (Web Preview)</Text>
        <Text className="text-gray-500 text-center mt-4 leading-6">
          The interactive map is optimized for our mobile application. On the web, you can view our {temples.length} sacred destinations via the directory or open Google Maps directly.
        </Text>
        
        <View className="w-full mt-8 space-y-4">
            <Pressable 
                onPress={() => navigation.goBack()}
                className="bg-white border border-gray-200 p-4 rounded-2xl flex-row items-center justify-center"
            >
                <ChevronLeft size={20} color={COLORS.dark} />
                <Text className="text-dark font-bold ml-2">Back to Explorer</Text>
            </Pressable>
            
            <Pressable 
                className="bg-primary p-4 rounded-2xl flex-row items-center justify-center"
                onPress={() => {
                    const url = `https://www.google.com/maps/search/temples+in+India`;
                    window.open(url, '_blank');
                }}
            >
                <ExternalLink size={20} color="white" />
                <Text className="text-white font-bold ml-2">Open Google Maps</Text>
            </Pressable>
        </View>
      </MotiView>
      
      {/* Floating Header */}
      <SafeAreaView className="absolute top-0 left-0 right-0">
        <View className="px-6 py-4 flex-row items-center">
          <Pressable
            onPress={() => navigation.goBack()}
            className="bg-white p-3 rounded-full shadow-lg"
          >
            <ChevronLeft size={24} color={COLORS.dark} />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
};

export default MapScreenWeb;
