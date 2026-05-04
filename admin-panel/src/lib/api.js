const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// Simple state to hold our mock token to mimic auth session in this MVP
let mockToken = '';

export const setMockToken = (token) => {
  mockToken = token;
};

export const getHeaders = () => {
  return {
    'Content-Type': 'application/json',
    ...(mockToken ? { 'Authorization': `Bearer ${mockToken}` } : {})
  };
};

export const api = {
  login: async (email, password) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) throw new Error('Login failed');
    return res.json();
  },
  
  getStats: async () => {
    const res = await fetch(`${API_URL}/stats`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch stats');
    return res.json();
  },

  getTemples: async () => {
    const res = await fetch(`${API_URL}/temples`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch temples');
    return res.json();
  },

  getApprovals: async () => {
    const res = await fetch(`${API_URL}/approvals`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch approvals');
    return res.json();
  },

  createTemple: async (data) => {
    const res = await fetch(`${API_URL}/temples`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to create temple');
    return res.json();
  },

  updateTemple: async (id, data) => {
    const res = await fetch(`${API_URL}/temples/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update temple');
    return res.json();
  },

  approveUpdate: async (id) => {
    const res = await fetch(`${API_URL}/approvals/${id}/approve`, {
      method: 'POST',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to approve');
    return res.json();
  },

  rejectUpdate: async (id) => {
    const res = await fetch(`${API_URL}/approvals/${id}/reject`, {
      method: 'POST',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to reject');
    return res.json();
  },

  getBookings: async () => {
    const res = await fetch(`${API_URL}/bookings`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch bookings');
    return res.json();
  },

  getDonations: async () => {
    const res = await fetch(`${API_URL}/donations`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch donations');
    return res.json();
  },
  
  getUsers: async () => {
    const res = await fetch(`${API_URL}/users`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch users');
    return res.json();
  },

  updateUser: async (id, data) => {
    const res = await fetch(`${API_URL}/users/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update user');
    return res.json();
  },

  uploadTempleMedia: async (id, file) => {
    const formData = new FormData();
    formData.append('image', file);
    
    const headers = getHeaders();
    delete headers['Content-Type']; // Let browser set boundary

    const res = await fetch(`${API_URL}/temples/${id}/media`, {
      method: 'POST',
      headers,
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload media');
    return res.json();
  }
};
