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
  createBooking: async (templeId, date) => {
    // Since mock token is empty, backend auth middleware might block if we don't pass a valid token.
    // For MVP, we can assume the user token is injected in client.js if implemented.
    const response = await apiClient.post('/bookings', { temple_id: templeId, date });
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
