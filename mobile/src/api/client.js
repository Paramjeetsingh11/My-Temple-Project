import axios from 'axios';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getApiUrl } from '../config';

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
  (response) => {
    // Standardized Response Handling: Unwrap data.data if it exists
    if (response.data && response.data.success === true && response.data.data !== undefined) {
      return { ...response, data: response.data.data };
    }
    return response;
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
