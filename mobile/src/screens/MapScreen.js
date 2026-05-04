import React, { useEffect, useState, useRef } from 'react';
import { View, Text, SafeAreaView, Pressable, StyleSheet, Dimensions, Platform } from 'react-native';
import MapView, { Marker, Callout, PROVIDER_GOOGLE } from 'react-native-maps';
import { ChevronLeft, Navigation, MapPin } from 'lucide-react-native';
import { COLORS } from '../utils/theme';
import { templeService } from '../api/services';
import { MotiView } from 'moti';

const { width, height } = Dimensions.get('window');

const MapScreen = ({ navigation }) => {
  const [temples, setTemples] = useState([]);
  const [loading, setLoading] = useState(true);
  const mapRef = useRef(null);

  useEffect(() => {
    loadTemples();
  }, []);

  const loadTemples = async () => {
    try {
      const data = await templeService.getTemples();
      setTemples(data);
    } catch (err) {
      console.error('Failed to load temples for map', err);
    } finally {
      setLoading(false);
    }
  };

  const initialRegion = {
    latitude: 20.5937,
    longitude: 78.9629,
    latitudeDelta: 20,
    longitudeDelta: 20,
  };

  return (
    <View className="flex-1 bg-white">
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        showsMyLocationButton
      >
        {temples.map((temple) => (
          <Marker
            key={temple.id}
            coordinate={{
              latitude: parseFloat(temple.latitude) || 20.5937,
              longitude: parseFloat(temple.longitude) || 78.9629,
            }}
            title={temple.name}
            description={temple.location}
          >
             <View className="bg-primary p-2 rounded-full border-2 border-white shadow-lg">
                <MapPin size={20} color="white" />
             </View>
             <Callout tooltip onPress={() => navigation.navigate('TempleDetail', { temple })}>
                <View className="bg-white p-4 rounded-2xl border border-gray-100 min-w-[200px] shadow-xl">
                    <Text className="text-dark font-bold text-lg">{temple.name}</Text>
                    <Text className="text-gray-500 text-sm mt-1">{temple.location}</Text>
                    <View className="bg-primary/10 self-start px-3 py-1.5 rounded-full mt-3">
                        <Text className="text-primary font-bold text-xs">View Details</Text>
                    </View>
                </View>
             </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Floating Header */}
      <SafeAreaView className="absolute top-0 left-0 right-0">
        <View className="px-6 py-4 flex-row items-center">
          <Pressable
            onPress={() => navigation.goBack()}
            className="bg-white p-3 rounded-full shadow-lg"
          >
            <ChevronLeft size={24} color={COLORS.dark} />
          </Pressable>
          <View className="flex-1 mx-4 bg-white/90 p-4 rounded-3xl shadow-lg border border-gray-100">
            <Text className="text-dark font-bold text-center">Sacred Destinations Map</Text>
          </View>
        </View>
      </SafeAreaView>

      {/* Stats Overlay */}
      <MotiView 
        from={{ opacity: 0, translateY: 50 }}
        animate={{ opacity: 1, translateY: 0 }}
        className="absolute bottom-10 left-6 right-6 bg-white p-6 rounded-[32px] shadow-2xl border border-gray-100"
      >
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-gray-400 text-xs font-bold uppercase tracking-widest">Temples Found</Text>
            <Text className="text-2xl font-bold text-dark">{temples.length}</Text>
          </View>
          <Pressable 
            className="bg-primary px-6 py-3 rounded-2xl flex-row items-center"
            onPress={() => {
                if (temples.length > 0) {
                    mapRef.current.animateToRegion({
                        latitude: parseFloat(temples[0].latitude),
                        longitude: parseFloat(temples[0].longitude),
                        latitudeDelta: 0.1,
                        longitudeDelta: 0.1,
                    }, 1000);
                }
            }}
          >
            <Navigation size={20} color="white" />
            <Text className="text-white font-bold ml-2">Center Map</Text>
          </Pressable>
        </View>
      </MotiView>
    </View>
  );
};

const styles = StyleSheet.create({
  map: {
    width: width,
    height: height,
  },
});

export default MapScreen;
