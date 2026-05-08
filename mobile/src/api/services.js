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
    const response = await apiClient.get(`/aarti/${templeId}`);
    return response.data;
  },
  getEvents: async (templeId) => {
    const response = await apiClient.get(`/events/${templeId}`);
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
  googleLogin: async () => {
    // This typically redirects to the backend auth URL
    // For mobile, we might use Linking or a WebView, 
    // but for this MVP, we'll assume the backend handles it via redirect
    window.location.href = `${apiClient.defaults.baseURL}/auth/google`;
  },
  getMe: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
  }
};


