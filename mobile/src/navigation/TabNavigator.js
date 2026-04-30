import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Home, Compass, BookMarked, User } from 'lucide-react-native';
import HomeScreen from '../screens/HomeScreen';
import ExploreScreen from '../screens/ExploreScreen';
import BookingsScreen from '../screens/BookingsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { COLORS } from '../utils/theme';
import { MotiView } from 'moti';

const Tab = createBottomTabNavigator();

/**
 * Animated tab icon wrapper – scales the icon on active state
 */
const TabIcon = ({ Icon, color, focused }) => (
  <MotiView
    animate={{ scale: focused ? 1.15 : 1 }}
    transition={{ type: 'spring', damping: 16, stiffness: 220 }}
  >
    <Icon size={24} color={color} />
  </MotiView>
);

const TabNavigator = () => (
  <Tab.Navigator
    screenOptions={{
      headerShown: false,
      tabBarStyle: {
        backgroundColor: '#FFFFFF',
        borderTopWidth: 0,
        height: Platform.OS === 'ios' ? 88 : 72,
        paddingBottom: Platform.OS === 'ios' ? 28 : 12,
        paddingTop: 10,
        // Premium shadow
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -8 },
        shadowOpacity: 0.08,
        shadowRadius: 24,
        elevation: 20,
        ...(Platform.OS === 'web' ? { boxShadow: '0 -4px 24px rgba(0,0,0,0.07)' } : {}),
      },
      tabBarActiveTintColor: COLORS.primary,
      tabBarInactiveTintColor: COLORS.gray,
      tabBarLabelStyle: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.2,
        marginTop: 2,
      },
      tabBarHideOnKeyboard: true,
    }}
  >
    <Tab.Screen
      name="Home"
      component={HomeScreen}
      options={{
        tabBarIcon: ({ color, focused }) => (
          <TabIcon Icon={Home} color={color} focused={focused} />
        ),
      }}
    />
    <Tab.Screen
      name="Explore"
      component={ExploreScreen}
      options={{
        tabBarIcon: ({ color, focused }) => (
          <TabIcon Icon={Compass} color={color} focused={focused} />
        ),
      }}
    />
    <Tab.Screen
      name="Bookings"
      component={BookingsScreen}
      options={{
        tabBarIcon: ({ color, focused }) => (
          <TabIcon Icon={BookMarked} color={color} focused={focused} />
        ),
      }}
    />
    <Tab.Screen
      name="Profile"
      component={ProfileScreen}
      options={{
        tabBarIcon: ({ color, focused }) => (
          <TabIcon Icon={User} color={color} focused={focused} />
        ),
      }}
    />
  </Tab.Navigator>
);

export default TabNavigator;
