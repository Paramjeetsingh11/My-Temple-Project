import apiClient from './client';

export const templeService = {
  getTemples: async (q = '') => {
    const url = q ? `/temples?q=${encodeURIComponent(q)}` : '/temples';
    const response = await apiClient.get(url);
    return response.data;
  },
  getTempleDetails: async (id) => {
    const response = await apiClient.get('/temples');
    return response.data.find(t => t.id === id);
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
  login: async (email, password) => {
    const response = await apiClient.post('/auth/login', { email, password });
    return response.data;
  }
};
