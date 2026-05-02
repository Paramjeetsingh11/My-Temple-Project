import axios from 'axios';

// Get API URL from env, default to localhost for simulator if missing
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// For MVP, we'll hardcode a token for the mobile user to pretend they are logged in
const MOCK_USER_TOKEN = 'mock_user_jwt_token_here_if_needed'; // Usually handled by auth state

apiClient.interceptors.request.use((config) => {
  // If we had a real auth context, we'd get the token from there
  // For MVP, we will let the backend handle mock auth by just passing an email or we can use a mock token
  // Let's assume the mobile user logged in via an endpoint and we saved the token
  // config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default apiClient;
