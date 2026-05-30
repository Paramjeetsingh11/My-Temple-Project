import axios from 'axios';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getApiUrl } from '../config';

const API_URL = getApiUrl();
const BASE_URL = API_URL.replace(/\/api$/, '');

// Helper to normalize localhost URLs for physical devices/emulators
const rewriteUrls = (obj) => {
  if (!obj) return obj;
  if (typeof obj === 'string') {
    if (obj.match(/^http:\/\/(localhost|127\.0\.0\.1):\d+/)) {
      return obj.replace(/^http:\/\/(localhost|127\.0\.0\.1):\d+/, BASE_URL);
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => rewriteUrls(item));
  }
  if (typeof obj === 'object') {
    const newObj = {};
    for (const key in obj) {
      newObj[key] = rewriteUrls(obj[key]);
    }
    return newObj;
  }
  return obj;
};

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
  (response) => {
    // Standardized Response Handling: Unwrap data.data if it exists
    let data = response.data;
    if (data && data.success === true && data.data !== undefined) {
      data = data.data;
    }
    
    // Normalize localhost URLs for mobile testing
    data = rewriteUrls(data);
    
    return { ...response, data };
  },
  async (error) => {
    if (error.response && error.response.status === 401) {
      console.warn('[AUTH] Mobile unauthorized access (401). Clearing session...');
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

export default apiClient;
