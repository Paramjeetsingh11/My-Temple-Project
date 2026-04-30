import React, { useMemo, useEffect, useRef } from 'react';
import { View, Text, SafeAreaView, Platform, Animated, Share } from 'react-native';
import { CheckCircle2, CalendarDays, Hash, MapPin, BedDouble, Share2, Home } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import AnimatedButton from '../components/AnimatedButton';
import { COLORS } from '../utils/theme';

// ─── Confetti particle ───────────────────────────────────────────────────────
const CONFETTI_COLORS = ['#FF7A00', '#C9A227', '#059669', '#6366F1', '#EC4899', '#FBBF24'];

const ConfettiPiece = ({ index }) => {
  const anim = useRef(new Animated.Value(0)).current;
  const startX = useMemo(() => Math.random() * 340, []);
  const drift = useMemo(() => (Math.random() - 0.5) * 80, []);
  const rotation = useMemo(() => Math.random() * 720 - 360, []);
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
  const size = useMemo(() => 6 + Math.random() * 7, []);
  const delay = useMemo(() => index * 45, [index]);

  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(anim, {
        toValue: 1,
        duration: 1600 + Math.random() * 600,
        useNativeDriver: true,
      }).start();
    }, delay);
    return () => clearTimeout(t);
  }, [anim, delay]);

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 700] });
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, drift] });
  const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rotation}deg`] });
  const opacity = anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: startX,
        width: size,
        height: size * 0.5,
        borderRadius: 2,
        backgroundColor: color,
        opacity,
        transform: [{ translateY }, { translateX }, { rotate }],
      }}
    />
  );
};

const ConfettiRain = () => (
  <View style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
    {Array.from({ length: 48 }).map((_, i) => (
      <ConfettiPiece key={i} index={i} />
    ))}
  </View>
);

// ─── Row helper ──────────────────────────────────────────────────────────────
const InfoRow = ({ icon: Icon, label, value, highlight = false }) => (
  <View className="flex-row items-center justify-between py-3 border-b border-gray-100">
    <View className="flex-row items-center flex-1 pr-3">
      <Icon size={18} color={COLORS.primary} />
      <Text className="text-gray-500 ml-2">{label}</Text>
    </View>
    <Text
      className={`font-bold ${highlight ? 'text-primary text-base' : 'text-dark'}`}
      numberOfLines={1}
    >
      {value}
    </Text>
  </View>
);

// ─── Main Screen ─────────────────────────────────────────────────────────────
const formatDate = () =>
  new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const makeBookingId = () => `TK-${Math.floor(100000 + Math.random() * 900000)}`;

const BookingConfirmationScreen = ({ route, navigation }) => {
  const { temple, room, bookingDate } = route.params || {};
  const bookingId = useMemo(() => makeBookingId(), []);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `🙏 My stay at ${temple?.name || 'Temple'} is confirmed!\nBooking ID: ${bookingId}\nRoom: ${room?.name || 'Premium Room'}\nDate: ${bookingDate || formatDate()}\n\nBooked via Tirtha Kshetra – Your Pilgrimage, Perfected.`,
      });
    } catch (_) {
      // mock – do nothing
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <LinearGradient colors={['#FFF7ED', '#FEFEFE']} className="flex-1">
        {/* Confetti overlay */}
        <ConfettiRain />

        <View className="flex-1 px-5 justify-center">
          {/* Success banner */}
          <MotiView
            from={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', damping: 14, stiffness: 120 }}
            className="items-center mb-6"
          >
            <LinearGradient
              colors={['#DCFCE7', '#BBF7D0']}
              className="w-24 h-24 rounded-full items-center justify-center mb-4"
              style={{
                shadowColor: '#059669',
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.25,
                shadowRadius: 20,
                elevation: 8,
              }}
            >
              <CheckCircle2 size={54} color="#059669" />
            </LinearGradient>
            <Text
              className="text-3xl font-bold text-dark text-center"
              style={{ letterSpacing: -0.5 }}
            >
              Booking Confirmed!
            </Text>
            <Text className="text-gray-500 mt-2 text-center px-4 leading-6">
              Your spiritual retreat is set. We&apos;ve reserved a premium stay for your sacred journey.
            </Text>
          </MotiView>

          {/* Booking ID card */}
          <MotiView
            from={{ opacity: 0, translateY: 24 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 300 }}
            className="rounded-3xl mb-4 overflow-hidden"
            style={{
              shadowColor: COLORS.primary,
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.14,
              shadowRadius: 22,
              elevation: 6,
              ...(Platform.OS === 'web' ? { boxShadow: '0 12px 35px rgba(255,122,0,0.14)' } : {}),
            }}
          >
            <LinearGradient
              colors={['#FF7A00', '#C9A227']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              className="px-5 py-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <Hash size={18} color="rgba(255,255,255,0.8)" />
                <Text className="text-white/80 ml-2 font-semibold">Booking ID</Text>
              </View>
              <Text className="text-white font-bold text-lg tracking-widest">{bookingId}</Text>
            </LinearGradient>
          </MotiView>

          {/* Details card */}
          <MotiView
            from={{ opacity: 0, translateY: 24 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 440 }}
            className="bg-white rounded-[28px] px-5 pt-2 pb-3 mb-6"
            style={
              Platform.OS === 'web'
                ? { boxShadow: '0 20px 50px rgba(26,26,26,0.10)' }
                : { elevation: 5 }
            }
          >
            <InfoRow icon={MapPin} label={temple?.name || 'Temple Stay'} value={room?.roomType || 'Premium Room'} />
            <InfoRow icon={BedDouble} label={room?.name || 'Reserved Room'} value={room?.price ? `₹${room.price}` : '—'} highlight />
            <InfoRow icon={CalendarDays} label="Check-in Date" value={bookingDate || formatDate()} />
          </MotiView>

          {/* Action buttons */}
          <MotiView
            from={{ opacity: 0, translateY: 18 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 450, delay: 580 }}
            className="space-y-3"
          >
            <AnimatedButton
              title="View Booking"
              onPress={() => navigation.navigate('MainTabs', { screen: 'Bookings' })}
            />
            <View className="flex-row mt-3">
              <View className="flex-1 mr-3">
                <AnimatedButton
                  title="Back to Home"
                  variant="outline"
                  onPress={() => navigation.navigate('MainTabs', { screen: 'Home' })}
                  icon={<Home size={18} color={COLORS.dark} />}
                />
              </View>
              <View className="flex-1">
                <AnimatedButton
                  title="Share"
                  variant="dark"
                  onPress={handleShare}
                  icon={<Share2 size={18} color={COLORS.white} />}
                />
              </View>
            </View>
          </MotiView>
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default BookingConfirmationScreen;
