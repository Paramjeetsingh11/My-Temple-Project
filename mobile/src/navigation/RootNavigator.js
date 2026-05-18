import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LandingScreen from '../screens/LandingScreen';
import PublicInfoScreen from '../screens/PublicInfoScreen';
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import VerifyOtpScreen from '../screens/VerifyOtpScreen';
import AuthSuccessScreen from '../screens/AuthSuccessScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import TabNavigator from './TabNavigator';
import TempleDetailScreen from '../screens/TempleDetailScreen';
import StayBookingScreen from '../screens/StayBookingScreen';
import DonationScreen from '../screens/DonationScreen';
import MapScreen from '../screens/MapScreen';
import StaffDashboardBridgeScreen from '../screens/StaffDashboardBridgeScreen';
import ProtectedRoute from '../components/ProtectedRoute';

const Stack = createNativeStackNavigator();

const ProtectedMainTabs = (props) => (
  <ProtectedRoute navigation={props.navigation} requireDevotee>
    <TabNavigator {...props} />
  </ProtectedRoute>
);

const protectedDevotee = (Component) => {
  const Wrapped = (props) => (
    <ProtectedRoute navigation={props.navigation} requireDevotee>
      <Component {...props} />
    </ProtectedRoute>
  );
  Wrapped.displayName = `Protected${Component.displayName || Component.name || 'Screen'}`;
  return Wrapped;
};

const ProtectedTempleDetail = protectedDevotee(TempleDetailScreen);
const ProtectedStayBooking = protectedDevotee(StayBookingScreen);
const ProtectedDonation = protectedDevotee(DonationScreen);
const ProtectedMap = protectedDevotee(MapScreen);

const RootNavigator = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Landing" component={LandingScreen} />
      <Stack.Screen name="About" component={PublicInfoScreen} />
      <Stack.Screen name="Contact" component={PublicInfoScreen} />
      <Stack.Screen name="BecomeTrustee" component={PublicInfoScreen} />
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="VerifyOtp" component={VerifyOtpScreen} />
      <Stack.Screen name="AuthSuccess" component={AuthSuccessScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="MainTabs" component={ProtectedMainTabs} />
      <Stack.Screen name="TempleDetail" component={ProtectedTempleDetail} />
      <Stack.Screen name="StayBooking" component={ProtectedStayBooking} />
      <Stack.Screen name="Donation" component={ProtectedDonation} />
      <Stack.Screen name="Map" component={ProtectedMap} />
      <Stack.Screen name="TrusteeDashboard" component={StaffDashboardBridgeScreen} />
      <Stack.Screen name="OperatorDashboard" component={StaffDashboardBridgeScreen} />
      <Stack.Screen name="SuperAdminDashboard" component={StaffDashboardBridgeScreen} />
    </Stack.Navigator>
  );
};

export default RootNavigator;
