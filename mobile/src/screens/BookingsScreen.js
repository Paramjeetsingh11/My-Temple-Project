import React, { useEffect, useState } from 'react';
import { Platform, View, Text, SafeAreaView, ScrollView, Pressable, RefreshControl } from 'react-native';
import { CalendarDays, Heart, Sparkles, ChevronRight, CheckCircle2, Clock } from 'lucide-react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';
import AnimatedButton from '../components/AnimatedButton';
import { bookingService, donationService } from '../api/services';

const STATUS_STYLE = {
  confirmed: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-100', Icon: CheckCircle2, iconColor: '#059669' },
  pending:   { bg: 'bg-blue-50',  text: 'text-blue-700',  border: 'border-blue-100',  Icon: Clock,         iconColor: '#3B82F6' },
  Booked:    { bg: 'bg-blue-50',  text: 'text-blue-700',  border: 'border-blue-100',  Icon: Clock,         iconColor: '#3B82F6' },
};

const BookingCard = ({ booking, index }) => {
  const statusKey = booking.status ? booking.status.toLowerCase() : 'booked';
  const style = STATUS_STYLE[statusKey] || STATUS_STYLE.Booked;
  const Icon = style.Icon;

  return (
    <MotiView
      from={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ delay: index * 90, type: 'timing', duration: 420 }}
      className={`bg-white rounded-3xl border mb-4 overflow-hidden ${style.border}`}
      style={
        Platform.OS === 'web'
          ? { boxShadow: '0 14px 36px rgba(26,26,26,0.09)' }
          : { elevation: 4 }
      }
    >
      <View style={{ height: 4, backgroundColor: statusKey === 'confirmed' ? '#059669' : '#3B82F6' }} />

      <View className="p-5">
        <View className="flex-row items-start justify-between mb-3">
          <View className="flex-1 pr-3">
            <Text
              className="text-xl font-bold text-dark"
              numberOfLines={1}
              style={{ letterSpacing: -0.3 }}
            >
              {booking.temple_name || 'Temple Stay'}
            </Text>
            <Text className="text-gray-400 mt-0.5 text-sm">{booking.room_type || 'Classic Room'}</Text>
          </View>
          <View className={`flex-row items-center px-3 py-1.5 rounded-full border ${style.bg} ${style.border}`}>
            <Icon size={13} color={style.iconColor} />
            <Text className={`font-bold text-xs ml-1 capitalize ${style.text}`}>{booking.status || 'Booked'}</Text>
          </View>
        </View>

        <View className="flex-row items-center justify-between pt-3 border-t border-gray-100">
          <View className="flex-row items-center">
            <CalendarDays size={15} color={COLORS.primary} />
            <Text className="text-gray-500 ml-1.5 text-sm">{new Date(booking.date).toLocaleDateString()}</Text>
          </View>
          {booking.price && <Text className="text-primary font-bold text-base">₹{booking.price}</Text>}
        </View>
      </View>
    </MotiView>
  );
};

const DonationRow = ({ donation, index }) => (
  <MotiView
    from={{ opacity: 0, translateX: -16 }}
    animate={{ opacity: 1, translateX: 0 }}
    transition={{ delay: index * 80, type: 'timing', duration: 380 }}
    className="bg-gray-50 rounded-3xl p-4 mb-3 border border-gray-100 flex-row items-center justify-between"
  >
    <View className="flex-row items-center flex-1 pr-3">
      <View className="w-10 h-10 rounded-2xl bg-orange-50 items-center justify-center">
        <Sparkles size={16} color={COLORS.secondary} />
      </View>
      <View className="ml-3 flex-1">
        <Text className="text-dark font-bold text-sm" numberOfLines={1}>
          {donation.temple_name || 'Sacred Offering'}
        </Text>
        <Text className="text-gray-400 text-xs mt-0.5">
          General Donation · {new Date(donation.created_at).toLocaleDateString()}
        </Text>
      </View>
    </View>
    <Text className="text-primary font-bold">₹{donation.amount}</Text>
  </MotiView>
);

const BookingsScreen = ({ navigation }) => {
  const [bookings, setBookings] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [bData, dData] = await Promise.all([
        bookingService.getBookings(),
        donationService.getDonations()
      ]);
      setBookings(bData);
      setDonations(dData);
    } catch (err) {
      console.error("Failed to fetch bookings/donations:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const totalDonated = donations.reduce((sum, d) => sum + parseFloat(d.amount), 0);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* Header */}
        <MotiView
          from={{ opacity: 0, translateY: -12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 400 }}
          className="px-6 pt-7 pb-4"
        >
          <Text className="text-4xl font-bold text-dark" style={{ letterSpacing: -0.8 }}>
            Bookings
          </Text>
          <Text className="text-gray-400 mt-1 text-sm font-medium">
            Your planned pilgrimages and offerings
          </Text>
        </MotiView>

        {/* Stats cards */}
        <MotiView
          from={{ opacity: 0, translateY: 16 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 420, delay: 80 }}
          className="flex-row px-6 mb-8"
        >
          {/* Stays card */}
          <LinearGradient
            colors={['#1A1A1A', '#2E2720']}
            className="flex-1 rounded-3xl p-5 mr-3"
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={Platform.OS === 'web' ? { boxShadow: '0 14px 30px rgba(26,26,26,0.18)' } : { elevation: 6 }}
          >
            <View className="flex-row items-center mb-3">
              <CalendarDays size={16} color="rgba(255,255,255,0.6)" />
              <Text className="text-white/60 ml-1.5 text-xs font-semibold">UPCOMING</Text>
            </View>
            <Text className="text-white text-3xl font-bold">{bookings.length}</Text>
            <Text className="text-white/50 text-xs mt-0.5">Stay bookings</Text>
          </LinearGradient>

          {/* Donations card */}
          <LinearGradient
            colors={[COLORS.primary, COLORS.secondary]}
            className="flex-1 rounded-3xl p-5"
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={Platform.OS === 'web' ? { boxShadow: '0 14px 30px rgba(255,122,0,0.22)' } : { elevation: 6 }}
          >
            <View className="flex-row items-center mb-3">
              <Heart size={16} color="rgba(255,255,255,0.7)" />
              <Text className="text-white/70 ml-1.5 text-xs font-semibold">DONATED</Text>
            </View>
            <Text className="text-white text-3xl font-bold">
              ₹{(totalDonated / 1000).toFixed(1)}K
            </Text>
            <Text className="text-white/60 text-xs mt-0.5">Total offerings</Text>
          </LinearGradient>
        </MotiView>

        {/* Upcoming Bookings */}
        <View className="px-6 mb-8">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-2xl font-bold text-dark" style={{ letterSpacing: -0.4 }}>
              Upcoming Stays
            </Text>
            <Pressable className="flex-row items-center" onPress={() => navigation.navigate('Explore')}>
              <Text className="text-primary font-bold text-sm">Explore</Text>
              <ChevronRight size={15} color={COLORS.primary} />
            </Pressable>
          </View>
          
          {loading ? (
             <Text className="text-gray-400 text-center py-10">Loading your journey...</Text>
          ) : bookings.length === 0 ? (
             <View className="bg-gray-50 rounded-3xl p-6 items-center border border-gray-100">
                <Text className="text-gray-400 text-sm">No upcoming stays yet.</Text>
             </View>
          ) : (
            bookings.map((booking, index) => (
              <BookingCard key={booking.id} booking={booking} index={index} />
            ))
          )}
        </View>

        {/* Donation History */}
        <View className="px-6 mb-8">
          <Text className="text-2xl font-bold text-dark mb-4" style={{ letterSpacing: -0.4 }}>
            Donation History
          </Text>
          {loading ? (
             <Text className="text-gray-400 text-center py-4">Loading offerings...</Text>
          ) : donations.length === 0 ? (
             <View className="bg-gray-50 rounded-3xl p-6 items-center border border-gray-100">
                <Text className="text-gray-400 text-sm">No donations yet.</Text>
             </View>
          ) : (
            donations.map((donation, index) => (
              <DonationRow key={donation.id} donation={donation} index={index} />
            ))
          )}
        </View>

        {/* CTA */}
        <View className="px-6">
          <AnimatedButton
            title="Explore More Temples"
            variant="outline"
            onPress={() => navigation.navigate('Explore')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default BookingsScreen;
