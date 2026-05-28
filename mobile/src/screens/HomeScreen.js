import React, { useEffect, useState, useCallback, memo } from 'react';
import {
  Platform,
  View,
  Text,
  ScrollView,
  SafeAreaView,
  FlatList,
  Pressable,
  RefreshControl,
  Modal,
  TextInput,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  Bell,
  User,
  MapPin,
  CalendarDays,
  HeartHandshake,
  Hotel,
  Flame,
  X,
  Clock,
  ShieldCheck,
} from 'lucide-react-native';
import { MotiView } from 'moti';
import { Image as ExpoImage } from 'expo-image';
import { COLORS } from '../utils/theme';
import { notificationService, templeService, authService, trusteeApplicationService } from '../api/services';
import HeroCarousel from '../components/HeroCarousel';

import TempleCard from '../components/TempleCard';
import TempleCardSkeleton from '../components/TempleCardSkeleton';
import SectionHeader from '../components/SectionHeader';
import SearchBar from '../components/SearchBar';
import AnimatedButton from '../components/AnimatedButton';



const QuickAction = memo(({ item, index, onPress }) => {
  const Icon = item.icon;
  return (
    <MotiView
      from={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ delay: 80 + index * 70, type: 'timing', duration: 400 }}
      className="items-center"
    >
      <Pressable
        onPress={onPress}
        android_ripple={{ color: 'rgba(0,0,0,0.06)', borderless: true }}
      >
        {({ pressed }) => (
          <MotiView
            animate={{ scale: pressed ? 0.92 : 1 }}
            transition={{ type: 'spring', damping: 18, stiffness: 260 }}
            className="w-16 h-16 bg-white rounded-2xl items-center justify-center mb-2 border border-gray-100"
            style={
              Platform.OS === 'web'
                ? { boxShadow: '0 10px 24px rgba(26,26,26,0.08)' }
                : { elevation: 4 }
            }
          >
            <Icon size={24} color={item.color} />
          </MotiView>
        )}
      </Pressable>
      <Text className="text-xs font-bold text-gray-600 text-center">{item.title}</Text>
    </MotiView>
  );
});
QuickAction.displayName = 'QuickAction';

const NearbyRow = memo(({ temple, onPress }) => (
  <Pressable
    onPress={onPress}
    android_ripple={{ color: 'rgba(255,122,0,0.08)' }}
  >
    {({ pressed }) => (
      <MotiView
        animate={{ scale: pressed ? 0.98 : 1 }}
        transition={{ type: 'spring', damping: 20, stiffness: 260 }}
        from={{ opacity: 0, translateX: -16 }}
        className="flex-row items-center bg-orange-50 rounded-3xl p-3 mb-4 border border-orange-100"
        style={
          Platform.OS === 'web'
            ? { boxShadow: '0 6px 18px rgba(255,122,0,0.07)' }
            : { elevation: 2 }
        }
      >
        <ExpoImage
          source={{ uri: temple.image }}
          className="w-20 h-20 rounded-2xl"
          contentFit="cover"
          transition={400}
          cachePolicy="memory-disk"
        />
        <View className="flex-1 ml-4">
          <Text className="text-base font-bold text-dark" numberOfLines={1}>
            {temple.name}
          </Text>
          <View className="flex-row items-center mt-1">
            <MapPin size={12} color={COLORS.gray} />
            <Text className="text-gray-500 text-xs ml-1" numberOfLines={1}>
              {temple.location}
            </Text>
          </View>
        </View>
        <View className="items-end">
          <Text className="text-primary font-bold text-sm">{temple.distance || '5km'}</Text>
          <Text className="text-gray-400 text-xs mt-0.5">away</Text>
        </View>
      </MotiView>
    )}
  </Pressable>
));
NearbyRow.displayName = 'NearbyRow';

const HomeScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [showTrusteeForm, setShowTrusteeForm] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [allEvents, setAllEvents] = useState([]);
  const [temples, setTemples] = useState([]);
  const [filteredTemples, setFilteredTemples] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState(null);
  const [trusteeForm, setTrusteeForm] = useState({
    applicant_name: '',
    email: '',
    phone: '',
    temple_name: '',
    temple_location: '',
    registration_number: '',
    message: '',
  });
  const [trusteeSubmitting, setTrusteeSubmitting] = useState(false);
  const [trusteeMessage, setTrusteeMessage] = useState('');

  const loadData = async () => {
    try {
      const [templeData, notifData, userData] = await Promise.all([
        templeService.getTemples(),
        notificationService.getNotifications(),
        authService.getMe()
      ]);
      
      // Deduplicate by ID — guard against any backend queries returning duplicate temple rows
      const uniqueTemples = [];
      const templeIds = new Set();
      (Array.isArray(templeData) ? templeData : []).forEach((t) => {
        if (t && t.id && !templeIds.has(t.id)) {
          templeIds.add(t.id);
          uniqueTemples.push(t);
        }
      });

      // Dynamic distance simulation (deterministic based on ID for MVP)
      const dataWithDistance = uniqueTemples.map(t => ({
        ...t,
        distance: `${(2 + (t.id % 5) * 1.5).toFixed(1)}km`
      }));

      setTemples(dataWithDistance);
      setFilteredTemples(dataWithDistance);
      setNotifications(notifData);
      setUser(userData);
      
      // Fetch events
      const eventPromises = uniqueTemples.slice(0, 3).map(t => templeService.getEvents(t.id));
      const eventResults = await Promise.all(eventPromises);
      setAllEvents(eventResults.flat());
    } catch (err) {
      console.error('Failed to load home data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const quickActions = [
    { title: 'Book Stay', icon: Hotel,        color: '#F97316', onPress: () => navigation.navigate('Explore') },
    { title: 'Donation',  icon: HeartHandshake,color: '#C9A227', onPress: () => navigation.navigate('Explore') },
    { title: 'Map View',  icon: MapPin,        color: '#0F766E', onPress: () => navigation.navigate('Map') },
    { title: 'Events',    icon: CalendarDays,  color: '#7C3AED', onPress: () => setShowEvents(true) },
    { title: 'Trustee',   icon: ShieldCheck,   color: '#2563EB', onPress: () => setShowTrusteeForm(true) },
  ];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, []);

  const renderFeaturedItem = useCallback(
    ({ item, index }) => (
      <TempleCard
        temple={item}
        horizontal
        index={index}
        onPress={() => navigation.navigate('TempleDetail', { id: item.id })}
      />
    ),
    [navigation]
  );



  const keyExtractor = useCallback((item) => item.id, []);

  const handleSearch = (query) => {
    setSearchQuery(query);
    if (!query) {
      setFilteredTemples(temples);
      return;
    }
    const filtered = temples.filter(t => 
      t.name.toLowerCase().includes(query.toLowerCase()) || 
      t.location.toLowerCase().includes(query.toLowerCase()) ||
      t.tag.toLowerCase().includes(query.toLowerCase())
    );
    setFilteredTemples(filtered);
  };

  const updateTrusteeField = (field, value) => {
    setTrusteeForm((current) => ({ ...current, [field]: value }));
  };

  const submitTrusteeApplication = async () => {
    setTrusteeSubmitting(true);
    setTrusteeMessage('');
    try {
      await trusteeApplicationService.submit(trusteeForm);
      setTrusteeMessage('Verification request submitted. Our platform team will contact you after review.');
      setTrusteeForm({
        applicant_name: '',
        email: '',
        phone: '',
        temple_name: '',
        temple_location: '',
        registration_number: '',
        message: '',
      });
    } catch (err) {
      const message = err?.response?.data?.message || 'Unable to submit trustee request right now.';
      setTrusteeMessage(message);
    } finally {
      setTrusteeSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />

      {/* ── Sticky top header ── */}
      <View
        className="px-6 flex-row justify-between items-center py-4 bg-white"
        style={Platform.OS === 'web' ? { boxShadow: '0 1px 0 rgba(0,0,0,0.04)' } : {}}
      >
        <View>
          <Text className="text-gray-400 text-sm font-semibold">Namaste 🙏</Text>
          <Text className="text-2xl font-bold text-dark" style={{ letterSpacing: -0.5 }}>
            {user?.name || 'Devotee'}
          </Text>
        </View>
        <View className="flex-row">
          <Pressable
            onPress={() => setShowNotifications(true)}
            className="bg-gray-100 p-3 rounded-full mr-3"
            android_ripple={{ color: 'rgba(0,0,0,0.08)', borderless: true }}
          >
            <Bell size={22} color={COLORS.dark} />
            <View className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
          </Pressable>
          <Pressable
            className="bg-primary p-3 rounded-full"
            onPress={() => navigation.navigate('MainTabs', { screen: 'Profile' })}
            android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}
          >
            <User size={22} color={COLORS.white} />
          </Pressable>
        </View>
      </View>

      {/* ── Scrollable content ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        decelerationRate="normal"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <HeroCarousel slides={temples.slice(0, 5).map(t => ({ id: t.id, image: t.image, title: t.name, location: t.location }))} />


        <View className="px-6 mt-5 flex-row justify-between items-center">
          <View className="flex-row items-center bg-orange-50 px-2.5 py-1.5 rounded-full border border-orange-100 flex-1 mr-2 justify-center">
            <Flame size={12} color={COLORS.primary} />
            <Text className="text-orange-700 text-xs font-bold ml-1.5 text-center">10,000+ devotees served</Text>
          </View>
          <View className="flex-row items-center bg-gray-50 px-2.5 py-1.5 rounded-full border border-gray-200 flex-1 ml-2 justify-center">
            <MapPin size={12} color={COLORS.gray} />
            <Text className="text-gray-600 text-xs font-bold ml-1.5 text-center">Trusted temples across India</Text>
          </View>
        </View>

        <View className="px-6 mt-6">
          <SearchBar 
            placeholder="Search by temple, city or ritual..." 
            value={searchQuery}
            onChangeText={handleSearch}
          />
        </View>


        <View className="mt-8">
          <SectionHeader
            title="Featured Temples"
            subtitle="Curated sacred destinations for you"
            onSeeAll={() => navigation.navigate('Explore')}
            style="px-6"
          />
          {loading ? (
            <FlatList
              data={[1, 2, 3]}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingLeft: 24, paddingRight: 8 }}
              keyExtractor={(item) => String(item)}
              renderItem={() => <TempleCardSkeleton horizontal />}
              scrollEnabled={false}
            />
          ) : (
            <FlatList
              data={filteredTemples}
              horizontal
              showsHorizontalScrollIndicator={false}

              contentContainerStyle={{ paddingLeft: 24, paddingRight: 8 }}
              keyExtractor={keyExtractor}
              renderItem={renderFeaturedItem}
              decelerationRate="fast"
              snapToInterval={288 + 20}
              snapToAlignment="start"
              removeClippedSubviews
              ListEmptyComponent={<Text className="text-gray-400 ml-6 py-4">No featured temples found.</Text>}
            />
          )}
        </View>

        <View className="mt-10 px-6">
          <SectionHeader
            title="Quick Actions"
            subtitle="Most-used pilgrimage flows"
          />
          <View className="flex-row flex-wrap justify-between">
            {quickActions.map((item, index) => (
              <QuickAction
                key={item.title}
                item={item}
                index={index}
                onPress={item.onPress}
              />
            ))}
          </View>
        </View>

        <View className="mt-10 px-6">
          <SectionHeader
            title="Popular Temples"
            subtitle="Most visited sacred destinations"
          />
          {loading ? (
            <>
              <TempleCardSkeleton />
              <TempleCardSkeleton />
            </>
          ) : (
            filteredTemples.slice(0, 3).map((temple, index) => (
              <TempleCard
                key={temple.id}
                temple={temple}
                index={index}
                onPress={() => navigation.navigate('TempleDetail', { id: temple.id })}
              />
            ))
          )}
          {!loading && filteredTemples.length === 0 && <Text className="text-gray-400 py-4">No popular temples found.</Text>}
        </View>

        <View className="mt-6 px-6 pb-12">
          <SectionHeader
            title="Nearby Temples"
            subtitle="Close to your current route"
          />
          {loading ? (
            <>
              <TempleCardSkeleton compact />
              <TempleCardSkeleton compact />
            </>
          ) : (
            filteredTemples.slice(3).map((temple) => (
              <NearbyRow
                key={temple.id}
                temple={temple}
                onPress={() => navigation.navigate('TempleDetail', { id: temple.id })}
              />
            ))
          )}
          {!loading && filteredTemples.length <= 3 && <Text className="text-gray-400 py-4">No nearby temples found.</Text>}
        </View>

      </ScrollView>

      {/* Notification Modal */}
      <Modal visible={showNotifications} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-[40px] p-8 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-6">
              <Text className="text-2xl font-bold text-dark">Notifications</Text>
              <Pressable onPress={() => setShowNotifications(false)} className="p-2 bg-gray-100 rounded-full">
                <X size={20} color={COLORS.dark} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {notifications.length === 0 ? (
                <Text className="text-gray-500 text-center py-10">No notifications yet.</Text>
              ) : notifications.map((notif) => (
                <View key={notif.id} className={`p-5 rounded-3xl mb-4 border ${notif.is_read ? 'bg-white border-gray-100' : 'bg-orange-50 border-orange-100'}`}>
                  <View className="flex-row justify-between items-start">
                    <Text className="text-lg font-bold text-dark capitalize">{notif.type || 'Notification'}</Text>
                    <View className="flex-row items-center">
                      <Clock size={12} color={COLORS.gray} />
                      <Text className="text-gray-400 text-xs ml-1">{new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                    </View>
                  </View>
                  <Text className="text-gray-500 mt-1">{notif.message}</Text>
                </View>
              ))}
              <View className="h-6" />
              <AnimatedButton title="Mark all as read" onPress={() => setShowNotifications(false)} variant="outline" />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Events (Spiritual Calendar) Modal */}
      <Modal visible={showEvents} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-[40px] p-8 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-6">
              <View>
                <Text className="text-2xl font-bold text-dark">Spiritual Calendar</Text>
                <Text className="text-gray-400 text-sm mt-0.5">Upcoming Sacred Events</Text>
              </View>
              <Pressable onPress={() => setShowEvents(false)} className="p-2 bg-gray-100 rounded-full">
                <X size={20} color={COLORS.dark} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {allEvents.length === 0 ? (
                <Text className="text-gray-500 text-center py-10">No upcoming events scheduled.</Text>
              ) : allEvents.map((event, index) => (
                <View key={index} className="p-5 rounded-3xl mb-4 border border-orange-100 bg-orange-50/30">
                  <View className="flex-row justify-between items-center mb-2">
                    <Text className="text-lg font-bold text-dark">{event.name}</Text>
                    <View className="bg-orange-100 px-3 py-1 rounded-full">
                        <Text className="text-primary font-bold text-[10px] uppercase">{new Date(event.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</Text>
                    </View>
                  </View>
                  <Text className="text-gray-500 leading-5">{event.description}</Text>
                </View>
              ))}
              <View className="h-6" />
              <AnimatedButton title="Explore More Temples" onPress={() => { setShowEvents(false); navigation.navigate('Explore'); }} variant="primary" />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Trustee Enquiry Modal */}
      <Modal visible={showTrusteeForm} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-[40px] p-7 max-h-[88%]">
            <View className="flex-row justify-between items-center mb-5">
              <View>
                <Text className="text-2xl font-bold text-dark">Trustee Enquiry</Text>
                <Text className="text-gray-400 text-sm mt-0.5">Submit details for Super Admin verification</Text>
              </View>
              <Pressable onPress={() => setShowTrusteeForm(false)} className="p-2 bg-gray-100 rounded-full">
                <X size={20} color={COLORS.dark} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                ['applicant_name', 'Applicant name'],
                ['email', 'Email address'],
                ['phone', 'Phone number'],
                ['temple_name', 'Temple name'],
                ['temple_location', 'Temple location'],
                ['registration_number', 'Trust registration number'],
              ].map(([field, placeholder]) => (
                <TextInput
                  key={field}
                  value={trusteeForm[field]}
                  onChangeText={(value) => updateTrusteeField(field, value)}
                  placeholder={placeholder}
                  keyboardType={field === 'email' ? 'email-address' : field === 'phone' ? 'phone-pad' : 'default'}
                  autoCapitalize={field === 'email' ? 'none' : 'words'}
                  className="bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 mb-3 text-dark"
                  placeholderTextColor="#9CA3AF"
                />
              ))}
              <TextInput
                value={trusteeForm.message}
                onChangeText={(value) => updateTrusteeField('message', value)}
                placeholder="Additional verification details"
                multiline
                numberOfLines={4}
                className="bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 mb-3 text-dark min-h-[110px]"
                placeholderTextColor="#9CA3AF"
                textAlignVertical="top"
              />
              {!!trusteeMessage && (
                <Text className="text-sm text-gray-600 mb-4 leading-5">{trusteeMessage}</Text>
              )}
              <AnimatedButton
                title={trusteeSubmitting ? 'Submitting...' : 'Submit Verification Request'}
                onPress={submitTrusteeApplication}
                variant="primary"
              />
              <View className="h-6" />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>

  );
};

export default HomeScreen;
