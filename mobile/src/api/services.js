import apiClient from './client';

export const templeService = {
  getTemples: async () => {
    const response = await apiClient.get('/temples');
    return response.data;
  },
  getTempleDetails: async (id) => {
    // Assuming backend might have a /temples/:id route later, for now we just use getTemples and filter locally
    const response = await apiClient.get('/temples');
    return response.data.find(t => t.id === id);
  }
};

export const bookingService = {
  createBooking: async (templeId, date, roomId) => {
    const response = await apiClient.post('/bookings', { temple_id: templeId, date, room_id: roomId });
    return response.data;
  }
};

export const donationService = {
  createDonation: async (templeId, amount) => {
    const response = await apiClient.post('/donations', { temple_id: templeId, amount });
    return response.data;
  }
};

export const authService = {
  login: async (email, password) => {
    const response = await apiClient.post('/auth/login', { email, password });
    return response.data;
  }
};
