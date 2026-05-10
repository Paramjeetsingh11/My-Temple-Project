import axios from 'axios';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { Platform } from 'react-native';

import Constants from 'expo-constants';

const getApiUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'web') return 'http://localhost:5000/api';
  
  // Dynamically get the LAN IP from Expo in development
  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const lanIp = debuggerHost.split(':')[0];
    return `http://${lanIp}:5000/api`;
  }
  
  // Fallback to the known Wi-Fi IP
  return 'http://192.168.1.2:5000/api';
};

const API_URL = getApiUrl();

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (err) {
    console.error('Error fetching token from storage', err);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response && error.response.status === 401) {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
      // Redirect to login if possible, or let the app state handle it
    }
    return Promise.reject(error);
  }
);

export default apiClient;

