import { Platform } from 'react-native';
import apiClient from './client';

export const templeService = {
  getTemples: async (q = '') => {
    const url = q ? `/temples?q=${encodeURIComponent(q)}` : '/temples';
    const response = await apiClient.get(url);
    return response.data;
  },
  getTempleDetails: async (id) => {
    const response = await apiClient.get(`/temples/${id}`);
    return response.data;
  },
  getAarti: async (templeId) => {
    const response = await apiClient.get(`/aarti/temple/${templeId}`);
    return response.data;
  },
  getEvents: async (templeId) => {
    const response = await apiClient.get(`/events/${templeId}`);
    return response.data;
  },
  getGallery: async (templeId) => {
    const response = await apiClient.get(`/public/temples/${templeId}/gallery`);
    return response.data;
  },
  getVerification: async (templeId) => {
    const response = await apiClient.get(`/public/temples/${templeId}/verification`);
    return response.data;
  },
  getRooms: async (templeId) => {
    const response = await apiClient.get(`/temples/${templeId}/rooms`);
    return response.data;
  }
};

export const favoriteService = {
  getFavorites: async () => {
    const response = await apiClient.get('/favorites');
    return response.data;
  },
  toggleFavorite: async (templeId) => {
    const response = await apiClient.post('/favorites/toggle', { temple_id: templeId });
    return response.data;
  }
};




export const bookingService = {
  createBooking: async (templeId, date, roomId) => {
    const response = await apiClient.post('/bookings', { temple_id: templeId, date, room_id: roomId });
    return response.data;
  },
  getBookings: async () => {
    const response = await apiClient.get('/bookings');
    return response.data;
  }
};

export const donationService = {
  createOrder: async (amount) => {
    const response = await apiClient.post('/donations/create-order', { amount });
    return response.data;
  },
  createDonation: async (templeId, amount, razorpayOrderId) => {
    const response = await apiClient.post('/donations', { 
        temple_id: templeId, 
        amount,
        razorpay_order_id: razorpayOrderId
    });
    return response.data;
  },
  getDonations: async () => {
    const response = await apiClient.get('/donations');
    return response.data;
  }
};

export const notificationService = {
  getNotifications: async () => {
    const response = await apiClient.get('/notifications');
    return response.data;
  },
  markAsRead: async (id) => {
    const response = await apiClient.put(`/notifications/${id}/read`);
    return response.data;
  }
};

export const trusteeApplicationService = {
  submit: async (payload) => {
    const response = await apiClient.post('/trustee/apply', payload);
    return response.data;
  }
};

export const authService = {
  register: async (name, email, password) => {
    const response = await apiClient.post('/auth/register', { name, email, password });
    return response.data;
  },
  verifyRegisterOtp: async (email, otp) => {
    const response = await apiClient.post('/auth/verify-register-otp', { email, otp });
    return response.data;
  },
  resendOtp: async (email, purpose = 'register') => {
    const response = await apiClient.post('/auth/resend-otp', { email, purpose });
    return response.data;
  },
  login: async (email, password) => {
    const response = await apiClient.post('/auth/login', { email, password });
    return response.data;
  },
  verifyLoginOtp: async (email, otp) => {
    const response = await apiClient.post('/auth/verify-login-otp', { email, otp });
    return response.data;
  },
  verifyOtp: async (email, otp) => {
    const response = await apiClient.post('/auth/verify-otp', { email, otp });
    return response.data;
  },
  googleLogin: async (platformRedirectUri) => {
    const redirectTarget = Platform.OS === 'web' ? platformRedirectUri || window.location.origin : platformRedirectUri;
    const googleAuthUrl = `${apiClient.defaults.baseURL}/auth/google?platform=${encodeURIComponent(redirectTarget)}`;
    window.location.href = googleAuthUrl;
  },
  googleMobileLogin: async (idToken) => {
    const response = await apiClient.post('/auth/google/mobile', { idToken });
    return response.data;
  },
  getGoogleMobileConfig: async () => {
    const response = await apiClient.get('/auth/google/mobile/config');
    return response.data;
  },
  forgotPasswordSendOtp: async (email) => {
    const response = await apiClient.post('/auth/forgot-password/send-otp', { email });
    return response.data;
  },
  forgotPasswordVerifyOtp: async (email, otp) => {
    const response = await apiClient.post('/auth/forgot-password/verify-otp', { email, otp });
    return response.data;
  },
  forgotPasswordReset: async (email, otp, password, confirmPassword) => {
    const response = await apiClient.post('/auth/forgot-password/reset', { email, otp, password, confirmPassword });
    return response.data;
  },
  getMe: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data?.user || response.data;
  }
};
