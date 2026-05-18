import React from 'react';
import { Platform, Pressable, SafeAreaView, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Flame,
  HeartHandshake,
  Landmark,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { COLORS } from '../utils/theme';

const featuredTemples = [
  {
    name: 'Kashi Vishwanath',
    location: 'Varanasi, Uttar Pradesh',
    image: 'https://images.unsplash.com/photo-1561361058-c24cecae35ca?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Meenakshi Amman',
    location: 'Madurai, Tamil Nadu',
    image: 'https://images.unsplash.com/photo-1592639296346-560c37a0f711?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Jagannath Dham',
    location: 'Puri, Odisha',
    image: 'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=900&q=80',
  },
];

const navItems = [
  ['Home', 'Landing'],
  ['About', 'About'],
  ['Contact', 'Contact'],
  ['Become Trustee', 'BecomeTrustee'],
];

const PillButton = ({ label, onPress, variant = 'primary', icon }) => {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: pressed ? 0.82 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View
        style={{
          minHeight: 48,
          paddingHorizontal: 18,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          backgroundColor: primary ? COLORS.primary : COLORS.white,
          borderWidth: primary ? 0 : 1,
          borderColor: COLORS.border,
        }}
      >
        <Text style={{ color: primary ? COLORS.white : COLORS.dark, fontWeight: '800', fontSize: 14 }}>{label}</Text>
        {icon ? <View style={{ marginLeft: 8 }}>{icon}</View> : null}
      </View>
    </Pressable>
  );
};

const PreviewCard = ({ item, index, compact }) => (
  <View
    style={{
      width: compact ? '100%' : 280,
      marginRight: compact ? 0 : 18,
      marginBottom: compact ? 18 : 0,
      borderRadius: 8,
      backgroundColor: COLORS.white,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: COLORS.border,
      ...(Platform.OS === 'web' ? { boxShadow: '0 16px 40px rgba(26,26,26,0.08)' } : { elevation: 3 }),
    }}
  >
    <ExpoImage source={{ uri: item.image }} style={{ height: 178, width: '100%' }} contentFit="cover" />
    <View style={{ padding: 16 }}>
      <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 18 }}>{item.name}</Text>
      <Text style={{ color: COLORS.gray, marginTop: 6, fontWeight: '600' }}>{item.location}</Text>
    </View>
  </View>
);

const SectionTitle = ({ kicker, title, body }) => (
  <View style={{ maxWidth: 760, marginBottom: 24 }}>
    <Text style={{ color: COLORS.primary, fontWeight: '900', fontSize: 12, letterSpacing: 0, textTransform: 'uppercase' }}>
      {kicker}
    </Text>
    <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 32, lineHeight: 39, marginTop: 8 }}>{title}</Text>
    {body ? <Text style={{ color: COLORS.gray, fontSize: 16, lineHeight: 25, marginTop: 12 }}>{body}</Text> : null}
  </View>
);

const LandingScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const isCompact = width < 700;
  const innerWidth = Math.min(width, 1180);

  const go = (screen) => navigation.navigate(screen);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.white }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View
          style={{
            paddingHorizontal: isCompact ? 18 : 32,
            paddingTop: 16,
            paddingBottom: 14,
            borderBottomWidth: 1,
            borderBottomColor: COLORS.border,
            backgroundColor: COLORS.white,
          }}
        >
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => go('Landing')} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <LinearGradient colors={[COLORS.primary, COLORS.secondary]} style={{ width: 42, height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: COLORS.white, fontWeight: '900' }}>TK</Text>
              </LinearGradient>
              <View style={{ marginLeft: 10 }}>
                <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 15 }}>Tirtha Kshetra</Text>
                <Text style={{ color: COLORS.gray, fontSize: 11, fontWeight: '700' }}>Digital Platform</Text>
              </View>
            </Pressable>
            {isWide ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {navItems.map(([label, screen]) => (
                  <Pressable key={label} onPress={() => go(screen)} style={{ paddingHorizontal: 12, paddingVertical: 10 }}>
                    <Text style={{ color: COLORS.dark, fontWeight: '800' }}>{label}</Text>
                  </Pressable>
                ))}
                <View style={{ marginLeft: 8 }}>
                  <PillButton label="Login" onPress={() => go('Login')} />
                </View>
              </View>
            ) : (
              <PillButton label="Login" onPress={() => go('Login')} />
            )}
          </View>
        </View>

        <LinearGradient colors={['#FFF8EF', '#FFFFFF']} style={{ paddingHorizontal: isCompact ? 18 : 32 }}>
          <View
            style={{
              width: innerWidth,
              maxWidth: '100%',
              alignSelf: 'center',
              minHeight: isWide ? 560 : undefined,
              paddingTop: isCompact ? 42 : 64,
              paddingBottom: 42,
              flexDirection: isWide ? 'row' : 'column',
              alignItems: 'center',
              gap: 32,
            }}
          >
            <View style={{ flex: 1, width: '100%' }}>
              <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF1DE', borderRadius: 24, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 18 }}>
                <Sparkles size={15} color={COLORS.primary} />
                <Text style={{ color: '#9A4B00', fontWeight: '900', marginLeft: 8, fontSize: 12 }}>Unified temple services platform</Text>
              </View>
              <Text style={{ color: COLORS.dark, fontSize: isCompact ? 42 : 60, lineHeight: isCompact ? 48 : 66, fontWeight: '900' }}>
                Discover sacred journeys with trusted temple access.
              </Text>
              <Text style={{ color: COLORS.gray, fontSize: 17, lineHeight: 27, marginTop: 18, maxWidth: 620 }}>
                A single public gateway for devotees, trustees, operators, and super admins to connect with verified temple experiences.
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 28 }}>
                <PillButton label="Explore Login" onPress={() => go('Login')} icon={<ArrowRight size={18} color={COLORS.white} />} />
                <PillButton label="Become Trustee" variant="outline" onPress={() => go('BecomeTrustee')} />
              </View>
            </View>
            <View style={{ flex: 1, width: '100%' }}>
              <ExpoImage
                source={{ uri: 'https://images.unsplash.com/photo-1606298855672-3efb63017be8?auto=format&fit=crop&w=1200&q=80' }}
                style={{ width: '100%', height: isCompact ? 300 : 460, borderRadius: 8 }}
                contentFit="cover"
              />
            </View>
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: isCompact ? 18 : 32, paddingVertical: 54 }}>
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center' }}>
            <SectionTitle
              kicker="Platform introduction"
              title="One platform for discovery, verified services, and governed temple operations."
              body="Public visitors see previews and information only. Authenticated users are routed automatically into the right devotee app or dashboard experience."
            />
            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 16 }}>
              {[
                [Landmark, 'Verified temple ecosystem', 'Temple previews are curated for public discovery while deeper services stay behind login.'],
                [Flame, 'Live Aarti previews', 'Visitors can learn what is available without entering protected devotee workflows.'],
                [ShieldCheck, 'Governed access', 'Trustee, operator, and super admin journeys continue through existing approval systems.'],
              ].map(([Icon, title, body]) => (
                <View key={title} style={{ flex: 1, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, padding: 22, backgroundColor: COLORS.white }}>
                  <Icon size={26} color={COLORS.primary} />
                  <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 18, marginTop: 14 }}>{title}</Text>
                  <Text style={{ color: COLORS.gray, lineHeight: 22, marginTop: 8 }}>{body}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: isCompact ? 18 : 32, paddingVertical: 54, backgroundColor: '#FAFAF9' }}>
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center' }}>
            <SectionTitle kicker="Featured temples preview" title="Sacred destinations at a glance." body="Preview verified temple profiles before signing in for personalized content, bookings, donations, and saved journeys." />
            <ScrollView horizontal={!isCompact} showsHorizontalScrollIndicator={false}>
              {featuredTemples.map((item, index) => <PreviewCard key={item.name} item={item} index={index} compact={isCompact} />)}
            </ScrollView>
          </View>
        </View>

        <View style={{ paddingHorizontal: isCompact ? 18 : 32, paddingVertical: 54 }}>
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center', flexDirection: isWide ? 'row' : 'column', gap: 18 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle kicker="Live Aarti preview" title="Know when sacred moments are available." body="Public previews highlight upcoming live worship windows. Viewing details and personalization remain available after login." />
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF7ED', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#FED7AA' }}>
                <Flame size={26} color={COLORS.primary} />
                <View style={{ marginLeft: 14 }}>
                  <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 17 }}>Evening Aarti Preview</Text>
                  <Text style={{ color: COLORS.gray, marginTop: 4 }}>Sample schedules and temple participation previews.</Text>
                </View>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <SectionTitle kicker="Festival/events preview" title="Stay close to upcoming celebrations." body="Browse public festival highlights, then sign in for full temple calendars and devotee-specific reminders." />
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <CalendarDays size={26} color="#0F766E" />
                <View style={{ marginLeft: 14 }}>
                  <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 17 }}>Festival Highlights</Text>
                  <Text style={{ color: COLORS.gray, marginTop: 4 }}>Seasonal previews for major temple events.</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: isCompact ? 18 : 32, paddingVertical: 54, backgroundColor: '#111827' }}>
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center', flexDirection: isWide ? 'row' : 'column', gap: 22, alignItems: isWide ? 'center' : 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.secondary, fontWeight: '900', fontSize: 12, textTransform: 'uppercase' }}>Why use platform</Text>
              <Text style={{ color: COLORS.white, fontWeight: '900', fontSize: 34, lineHeight: 41, marginTop: 8 }}>Built for trust, access, and everyday temple operations.</Text>
              <Text style={{ color: '#D1D5DB', fontSize: 16, lineHeight: 25, marginTop: 12 }}>A calm public front door, a protected devotee app, and existing admin dashboards working under one authentication direction.</Text>
            </View>
            <View style={{ flex: 1, gap: 12 }}>
              {[
                [Building2, 'Verified institution workflows'],
                [HeartHandshake, 'Devotee-first spiritual services'],
                [ShieldCheck, 'Role-based protected access'],
              ].map(([Icon, text]) => (
                <View key={text} style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                  <Icon size={22} color={COLORS.secondary} />
                  <Text style={{ color: COLORS.white, fontWeight: '800', marginLeft: 12 }}>{text}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: isCompact ? 18 : 32, paddingVertical: 56 }}>
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center', alignItems: isWide ? 'center' : 'flex-start' }}>
            <Text style={{ color: COLORS.dark, fontWeight: '900', fontSize: 34, lineHeight: 40, textAlign: isWide ? 'center' : 'left' }}>Manage a temple or trust?</Text>
            <Text style={{ color: COLORS.gray, fontSize: 16, lineHeight: 25, marginTop: 10, maxWidth: 700, textAlign: isWide ? 'center' : 'left' }}>
              Submit a trustee verification request. The existing Super Admin review and approval workflow remains the source of truth.
            </Text>
            <View style={{ marginTop: 22 }}>
              <PillButton label="Become Trustee" onPress={() => go('BecomeTrustee')} icon={<ArrowRight size={18} color={COLORS.white} />} />
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: isCompact ? 18 : 32, paddingVertical: 28, borderTopWidth: 1, borderTopColor: COLORS.border }}>
          <View style={{ width: innerWidth, maxWidth: '100%', alignSelf: 'center', flexDirection: isWide ? 'row' : 'column', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: COLORS.dark, fontWeight: '900' }}>Tirtha Kshetra Digital Platform</Text>
            <Text style={{ color: COLORS.gray }}>Public previews only. Sign in for protected services.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default LandingScreen;
