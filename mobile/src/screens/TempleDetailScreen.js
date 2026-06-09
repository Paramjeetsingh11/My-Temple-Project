import React, { useRef, useState, useEffect } from 'react';
import { Platform, View, Text, ScrollView, SafeAreaView, Pressable, Dimensions, Animated, ActivityIndicator, Share, Linking } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { ChevronLeft, Share2, MapPin, Clock, Calendar, Heart, Navigation, Star, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { MotiView } from 'moti';
import { templeService, favoriteService } from '../api/services';

const HEADER_SCROLL_THRESHOLD = 280;

const buildStableKey = (prefix, item, index, fields = []) => {
  const parts = fields
    .map((field) => item?.[field])
    .filter((value) => value !== undefined && value !== null && value !== '');

  if (item?.id !== undefined && item?.id !== null && item?.id !== '') {
    parts.unshift(item.id);
  }

  return `${prefix}-${parts.join('-') || 'item'}-${index}`;
};

const parseMaybeJson = (value, fallback) => {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch (_e) {
    return value;
  }
};

const toTextList = (value) => {
  const parsed = parseMaybeJson(value, []);
  if (Array.isArray(parsed)) {
    return parsed.map((item) => typeof item === 'object' ? (item.caption || item.name || item.alt || JSON.stringify(item)) : String(item)).filter(Boolean);
  }
  if (parsed && typeof parsed === 'object') {
    return Object.entries(parsed).map(([key, item]) => `${key}: ${item}`);
  }
  return parsed ? [String(parsed)] : [];
};

const TempleDetailScreen = ({ route, navigation }) => {
  const { id, templeId, temple: initialTemple } = route.params || {};
  const effectiveTempleId = id || templeId || initialTemple?.id;

  const { width } = Dimensions.get('window');
  const scrollY = useRef(new Animated.Value(0)).current;
  const [headerTitle, setHeaderTitle] = useState(false);
  const [liked, setLiked] = useState(false);
  const [aartiList, setAartiList] = useState([]);
  const [eventList, setEventList] = useState([]);
  const [galleryList, setGalleryList] = useState([]);
  const [temple, setTemple] = useState(initialTemple || null);
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const formatTime = (timeStr) => {
    if (!timeStr) return 'N/A';
    try {
      // Handle HH:mm:ss format
      const [hours, minutes] = timeStr.split(':');
      const h = parseInt(hours, 10);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      return `${h12}:${minutes} ${ampm}`;
    } catch (_e) {
      return timeStr;
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!effectiveTempleId) {
        setError('Invalid Temple ID');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const [templeData, aartiResponse, eventResponse, galleryResponse, verificationResponse, favorites] = await Promise.all([
          templeService.getTempleDetails(effectiveTempleId),
          templeService.getAarti(effectiveTempleId),
          templeService.getEvents(effectiveTempleId),
          templeService.getGallery(effectiveTempleId),
          templeService.getVerification(effectiveTempleId),
          favoriteService.getFavorites()
        ]);

        const safeTemple = templeData?.data || templeData;
        const safeVerification = verificationResponse?.data || verificationResponse;
        setTemple(safeTemple);
        setVerification(safeVerification);

        // Task 3: Add Debug Logging
        console.log('AARTI API RAW RESPONSE:', aartiResponse);

        // Task 2: Fix Frontend Response Parsing
        const rawAartis = Array.isArray(aartiResponse)
          ? aartiResponse
          : aartiResponse?.data?.data || aartiResponse?.data || aartiResponse?.aartis || [];
        
        console.log('PARSED AARTI LIST:', rawAartis);
        
        const sortedAartis = [...rawAartis]
          .filter(a => a && (a.status === 'active' || a.status === undefined) && !a.is_deleted)
          .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

        setAartiList(sortedAartis);

        const safeEventData = Array.isArray(eventResponse)
          ? eventResponse
          : eventResponse?.data || eventResponse?.events || [];
        setEventList(safeEventData);

        const safeGalleryData = Array.isArray(galleryResponse)
          ? galleryResponse
          : galleryResponse?.data || galleryResponse?.media || [];
        setGalleryList(safeGalleryData);

        setLiked(Array.isArray(favorites) && favorites.some(f => f.temple_id === Number(effectiveTempleId)));
      } catch (err) {
        console.error('Failed to fetch temple detail data', err);
        setError('Unable to load temple details. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [effectiveTempleId]);

  const handleToggleFavorite = async () => {
    if (!temple) return;
    try {
      const res = await favoriteService.toggleFavorite(temple.id);
      setLiked(res.status === 'added');
    } catch (err) {
      console.error('Failed to toggle favorite', err);
    }
  };

  const handleShare = async () => {
    if (!temple) return;
    try {
      await Share.share({
        message: `Experience the divine grace of ${temple.name} in ${temple.location}. Download Tirtha Kshetra App now!`,
        url: 'https://tirthakshetra.example.com',
        title: temple.name
      });
    } catch (err) {
      console.error('Share error', err);
    }
  };

  const handleGetDirections = () => {
    if (!temple) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${temple.latitude || ''},${temple.longitude || ''}&destination_place_id=${temple.name},${temple.location}`;
    Linking.openURL(url);
  };

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    {
      useNativeDriver: false,
      listener: (event) => {
        const y = event.nativeEvent.contentOffset.y;
        setHeaderTitle(y > HEADER_SCROLL_THRESHOLD);
      },
    }
  );

  const ctaShadowOpacity = scrollY.interpolate({
    inputRange: [0, 200, 400],
    outputRange: [0.06, 0.14, 0.24],
    extrapolate: 'clamp',
  });

  const Divider = () => (
    <View className="my-6 flex-row items-center">
      <View className="flex-1 h-px bg-gray-100" />
      <View className="mx-3 w-1.5 h-1.5 rounded-full bg-orange-200" />
      <View className="flex-1 h-px bg-gray-100" />
    </View>
  );

  const historyText = temple?.history || '';
  const verificationStatus = verification?.verification_status || temple?.verification_status || 'PENDING_ASSIGNMENT';
  const verificationLabel = verification?.display_status || (
    verificationStatus === 'VERIFIED' ? 'Verified Temple' : 'Verification Pending'
  );
  const isVerifiedTemple = verification?.verified || temple?.verified_temple || verificationStatus === 'VERIFIED';
  const facilities = toTextList(temple?.facilities);
  const rules = toTextList(temple?.rules);
  const announcements = toTextList(temple?.announcements);
  const contacts = toTextList(temple?.contact_information);
  const imageMetadata = toTextList(temple?.images_metadata);

  // Task 5: Add Enterprise Error State UI
  if (error) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center px-6">
        <AlertCircle size={48} color={COLORS.primary} />
        <Text className="text-xl font-bold text-dark mt-4 text-center">{error}</Text>
        <Pressable 
          className="mt-6 bg-primary px-8 py-3 rounded-full"
          onPress={() => navigation.goBack()}
        >
          <Text className="text-white font-bold">Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // Task 5: Add Enterprise Loading State UI
  if (loading && !temple) {
    return (
      <View className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text className="mt-4 text-gray-500 font-medium">Loading sacred details...</Text>
      </View>
    );
  }

  // If no temple found at all
  if (!temple) return null;

  return (
    <View className="flex-1 bg-white">
      {/* ── Sticky header ── */}
      <MotiView
        animate={{ opacity: headerTitle ? 1 : 0 }}
        transition={{ type: 'timing', duration: 220 }}
        pointerEvents={headerTitle ? 'auto' : 'none'}
        className="absolute top-0 left-0 right-0 z-50"
        style={{ paddingTop: Platform.OS === 'ios' ? 54 : 36 }}
      >
        <LinearGradient
          colors={['rgba(255,255,255,0.98)', 'rgba(255,255,255,0.92)']}
          className="px-6 pb-3 flex-row items-center"
          style={{ borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.06)' }}
        >
          <Pressable
            onPress={() => navigation.goBack()}
            className="bg-gray-100 p-2 rounded-full mr-4"
          >
            <ChevronLeft size={22} color={COLORS.dark} />
          </Pressable>
          <Text className="text-dark font-bold text-lg flex-1" numberOfLines={1}>
            {temple.name}
          </Text>
        </LinearGradient>
      </MotiView>

      <Animated.ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        decelerationRate="normal"
      >
        {/* ── Hero image ── */}
        <View className="relative">
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {(temple?.images || [temple?.image || 'https://images.unsplash.com/photo-1544011501-a992d975a239?q=80&w=2000&auto=format&fit=crop']).map((image, index) => (
              <ExpoImage
                key={`temple-image-${image || 'fallback'}-${index}`}
                source={{ uri: image }}
                style={{ width, height: 440 }}
                contentFit="cover"
                transition={400}
              />
            ))}
          </ScrollView>

          <LinearGradient
            colors={['rgba(0,0,0,0.0)', 'rgba(0,0,0,0.08)', 'rgba(0,0,0,0.65)']}
            locations={[0, 0.4, 1]}
            className="absolute inset-0"
          />

          {/* Floating header buttons */}
          <SafeAreaView className="absolute top-0 left-0 right-0">
            <View className="flex-row justify-between px-6 py-4">
              <Pressable
                onPress={() => navigation.goBack()}
                className="bg-white/90 p-3 rounded-full"
                style={{
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.15,
                  shadowRadius: 10,
                  elevation: 4,
                }}
              >
                <ChevronLeft size={24} color={COLORS.dark} />
              </Pressable>
              <View className="flex-row">
                <Pressable onPress={handleShare} className="bg-white/90 p-3 rounded-full mr-3">
                  <Share2 size={22} color={COLORS.dark} />
                </Pressable>
                <Pressable
                  onPress={handleToggleFavorite}
                  className="bg-white/90 p-3 rounded-full"
                >
                  <Heart
                    size={22}
                    color={liked ? '#EF4444' : COLORS.dark}
                    fill={liked ? '#EF4444' : 'transparent'}
                  />
                </Pressable>
              </View>

            </View>
          </SafeAreaView>

          {/* Title overlay */}
          <View className="absolute bottom-8 left-6 right-6">
            <View className="bg-white/20 self-start px-3 py-1.5 rounded-full mb-3">
              <Text
                className="text-white font-bold text-xs"
                style={{ textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
              >
                {temple.tag}
              </Text>
            </View>
            <Text
              className="text-white text-4xl font-bold"
              style={{ textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8 }}
            >
              {temple.name}
            </Text>

            {/* Trust Badge */}
            <View className="flex-row items-center mt-2 flex-wrap">
              <View className="flex-row items-center bg-white/20 px-2.5 py-1 rounded-full mr-2 mb-2 border border-white/30">
                {isVerifiedTemple ? <CheckCircle2 size={10} color="#fff" /> : <ShieldCheck size={10} color="#fff" />}
                <Text className="text-white text-[11px] font-bold ml-1.5">{verificationLabel}</Text>
              </View>
            </View>

            <View className="flex-row items-center mt-1">
              <MapPin size={16} color="rgba(255,255,255,0.9)" />
              <Text
                className="text-white/90 ml-2"
                style={{ textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
              >
                {temple.location}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Content card ── */}
        <View className="px-6 -mt-5 bg-white rounded-t-[32px] pt-8 pb-44">
          <MotiView
            from={{ opacity: 0, translateY: 24 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600 }}
          >
            {/* Rating + visitors */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center bg-orange-50 px-4 py-3 rounded-2xl">
                <Star size={18} color={COLORS.secondary} fill={COLORS.secondary} />
                <Text className="text-lg font-bold text-dark ml-2">{temple.rating}</Text>
                <Text className="text-gray-500 ml-1 text-sm">rating</Text>
              </View>
              <View className="bg-gray-100 px-4 py-3 rounded-2xl items-center">
                <Text className="text-dark font-bold">{temple.visitors}</Text>
                <Text className="text-gray-500 text-xs">annual visits</Text>
              </View>
            </View>

            <Divider />

            {/* Timings + Aarti */}
            <View className="flex-row">
              <View className="bg-gray-50 px-4 py-4 rounded-2xl flex-row items-center flex-1 mr-3 border border-gray-100">
                <Clock size={20} color={COLORS.secondary} />
                <View className="ml-3">
                  <Text className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Timings</Text>
                  <Text className="text-sm font-bold text-dark mt-0.5">{temple?.timings ? temple.timings.split(' - ')[0] : 'N/A'}</Text>
                </View>
              </View>
              <View className="bg-gray-50 px-4 py-4 rounded-2xl flex-row items-center flex-1 border border-gray-100">
                <Calendar size={20} color={COLORS.secondary} />
                <View className="ml-3">
                  <Text className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Next Aarti</Text>
                  <Text className="text-sm font-bold text-dark mt-0.5">
                    {Array.isArray(aartiList) && aartiList.length > 0 && aartiList[0]
                      ? `${aartiList[0]?.aarti_name || aartiList[0]?.name} (${formatTime(aartiList[0]?.start_time)})` 
                      : 'N/A'}
                  </Text>
                </View>
              </View>
            </View>

            <Divider />

            {/* Temple Story */}
            <Text className="text-2xl font-bold text-dark mb-3" style={{ letterSpacing: -0.4 }}>
              Temple Story
            </Text>
            <Text className="text-gray-500 text-base leading-7">{temple.description}</Text>

            {historyText ? (
              <>
                <Divider />
                <Text className="text-2xl font-bold text-dark mb-3" style={{ letterSpacing: -0.4 }}>
                  Sacred History
                </Text>
                <Text className="text-gray-500 text-base leading-7">{historyText}</Text>
              </>
            ) : null}

            {(announcements.length > 0 || facilities.length > 0 || rules.length > 0 || contacts.length > 0 || imageMetadata.length > 0) && (
              <>
                <Divider />
                {announcements.length > 0 && (
                  <View className="bg-amber-50 p-5 rounded-3xl border border-amber-100 mb-4">
                    <Text className="text-lg font-bold text-dark mb-3">Announcements</Text>
                    {announcements.map((item, index) => (
                      <Text key={`announcement-${index}-${item}`} className="text-gray-600 mb-2">- {item}</Text>
                    ))}
                  </View>
                )}
                <View>
                  {facilities.length > 0 && (
                    <View className="bg-gray-50 p-5 rounded-3xl border border-gray-100 mb-4">
                      <Text className="text-lg font-bold text-dark mb-3">Facilities</Text>
                      {facilities.map((item, index) => (
                        <Text key={`facility-${index}-${item}`} className="text-gray-600 mb-2">- {item}</Text>
                      ))}
                    </View>
                  )}
                  {rules.length > 0 && (
                    <View className="bg-gray-50 p-5 rounded-3xl border border-gray-100 mb-4">
                      <Text className="text-lg font-bold text-dark mb-3">Visitor Guidelines</Text>
                      {rules.map((item, index) => (
                        <Text key={`rule-${index}-${item}`} className="text-gray-600 mb-2">- {item}</Text>
                      ))}
                    </View>
                  )}
                  {contacts.length > 0 && (
                    <View className="bg-gray-50 p-5 rounded-3xl border border-gray-100 mb-4">
                      <Text className="text-lg font-bold text-dark mb-3">Contact Information</Text>
                      {contacts.map((item, index) => (
                        <Text key={`contact-${index}-${item}`} className="text-gray-600 mb-2">{item}</Text>
                      ))}
                    </View>
                  )}
                  {imageMetadata.length > 0 && (
                    <View className="bg-gray-50 p-5 rounded-3xl border border-gray-100">
                      <Text className="text-lg font-bold text-dark mb-3">Gallery Notes</Text>
                      {imageMetadata.map((item, index) => (
                        <Text key={`image-note-${index}-${item}`} className="text-gray-600 mb-2">- {item}</Text>
                      ))}
                    </View>
                  )}
                </View>
              </>
            )}

            <Divider />

            {/* Aarti Schedule */}
            <Text className="text-2xl font-bold text-dark mb-4" style={{ letterSpacing: -0.4 }}>
              Aarti Schedule
            </Text>
            <View
              className="bg-orange-50 p-5 rounded-3xl border border-orange-100"
              style={Platform.OS === 'web' ? { boxShadow: '0 14px 35px rgba(255,122,0,0.10)' } : { elevation: 2 }}
            >
              {/* Task 4: Fix .map() crash with defensive rendering */}
              {loading ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : Array.isArray(aartiList) && aartiList.length > 0 ? (
                aartiList.map((aarti, index) => (
                  <View
                    key={buildStableKey('aarti', aarti, index, ['temple_id', 'aarti_name', 'start_time', 'end_time'])}
                    className={`flex-col ${index < aartiList.length - 1 ? 'mb-4 pb-4 border-b border-orange-100' : ''}`}
                  >
                    <View className="flex-row justify-between items-center">
                      <View className="flex-row items-center">
                        <View className="w-2 h-2 rounded-full bg-primary mr-3" />
                        <Text className="text-base text-dark font-semibold">
                          {aarti?.aarti_name || aarti?.name || 'Aarti'}
                        </Text>
                      </View>
                      <Text className="text-base text-primary font-bold">
                        {formatTime(aarti?.start_time)}
                      </Text>
                    </View>
                    {(aarti?.description || aarti?.end_time) && (
                      <View className="ml-5 mt-1">
                        {aarti?.description && <Text className="text-gray-500 text-xs">{aarti.description}</Text>}
                        {aarti?.end_time && <Text className="text-gray-400 text-[10px] mt-0.5 italic">Ends at {formatTime(aarti.end_time)}</Text>}
                      </View>
                    )}
                  </View>
                ))
              ) : (
                <Text className="text-gray-500 text-center py-4">No aarti rituals scheduled today.</Text>
              )}
            </View>

            <Divider />

            {/* Published Gallery */}
            <Text className="text-2xl font-bold text-dark mb-4" style={{ letterSpacing: -0.4 }}>
              Temple Gallery
            </Text>
            {loading ? (
              <ActivityIndicator color={COLORS.primary} />
            ) : Array.isArray(galleryList) && galleryList.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-1">
                {galleryList
                  .filter((item) => item && String(item?.media_type || item?.asset_type || '').toUpperCase() !== 'TEMPLE_DOCUMENT')
                  .map((item, index) => (
                    <View key={buildStableKey('gallery', item, index, ['temple_id', 'title', 'file_url'])} className="w-64 mr-4">
                      <ExpoImage
                        source={{ uri: item?.file_url || item?.url }}
                        style={{ width: 256, height: 170, borderRadius: 24 }}
                        contentFit="cover"
                        transition={300}
                      />
                      <Text className="text-dark font-bold mt-3" numberOfLines={1}>{item?.title || item?.media_type || 'Temple media'}</Text>
                      {item?.description ? <Text className="text-gray-500 text-xs mt-1" numberOfLines={2}>{item.description}</Text> : null}
                    </View>
                  ))}
              </ScrollView>
            ) : (
              <Text className="text-gray-500 text-center py-4">No published gallery photos yet.</Text>
            )}

            <Divider />

            {/* Upcoming Events */}
            <Text className="text-2xl font-bold text-dark mb-4" style={{ letterSpacing: -0.4 }}>
              Upcoming Events
            </Text>
            {loading ? (
              <ActivityIndicator color={COLORS.primary} />
            ) : Array.isArray(eventList) && eventList.length > 0 ? (
              eventList.map((event, index) => event ? (
                <View
                  key={buildStableKey('event', event, index, ['temple_id', 'name', 'date'])}
                  className="bg-gray-50 p-5 rounded-3xl mb-4 border border-gray-100"
                >
                  <Text className="text-lg font-bold text-dark">{event?.name}</Text>
                  <Text className="text-primary font-bold text-xs mt-1">{event?.date ? new Date(event.date).toLocaleDateString() : ''}</Text>
                  <Text className="text-gray-500 mt-2 leading-5">{event?.description}</Text>
                </View>
              ) : null)
            ) : (
              <Text className="text-gray-500 text-center py-4">No upcoming events found.</Text>
            )}

          </MotiView>
        </View>
      </Animated.ScrollView>

      {/* ── Floating CTA ── */}
      <Animated.View
        className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-5 py-5"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -6 },
          shadowOpacity: ctaShadowOpacity,
          shadowRadius: 18,
          elevation: 12,
        }}
      >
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
          onPress={handleGetDirections}
        />

      </Animated.View>
    </View>
  );
};

export default TempleDetailScreen;
