const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const getHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

export const api = {
  login: async (email, password) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json' 
      },
      body: JSON.stringify({ email, password, isAdmin: true })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Login failed. Please verify your credentials.');
    return data;
  },

  
  getStats: async () => {
    const res = await fetch(`${API_URL}/stats`, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Failed to fetch stats (Status: ${res.status})`);
    return res.json();
  },

  getTemples: async () => {
    const res = await fetch(`${API_URL}/temples`, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Failed to fetch temples (Status: ${res.status})`);
    return res.json();
  },

  getApprovals: async () => {
    const res = await fetch(`${API_URL}/approvals`, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Failed to fetch approvals (Status: ${res.status})`);
    return res.json();
  },

  createTemple: async (data) => {
    const res = await fetch(`${API_URL}/temples`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`Failed to create temple (Status: ${res.status})`);
    return res.json();
  },

  updateTemple: async (id, data) => {
    const res = await fetch(`${API_URL}/temples/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`Failed to update temple (Status: ${res.status})`);
    return res.json();
  },

  approveUpdate: async (id) => {
    const res = await fetch(`${API_URL}/approvals/${id}/approve`, {
      method: 'POST',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to approve (Status: ${res.status})`);
    return res.json();
  },

  rejectUpdate: async (id) => {
    const res = await fetch(`${API_URL}/approvals/${id}/reject`, {
      method: 'POST',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to reject (Status: ${res.status})`);
    return res.json();
  },

  getBookings: async () => {
    const res = await fetch(`${API_URL}/bookings`, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Failed to fetch bookings (Status: ${res.status})`);
    return res.json();
  },

  getDonations: async () => {
    const res = await fetch(`${API_URL}/donations`, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Failed to fetch donations (Status: ${res.status})`);
    return res.json();
  },
  
  getUsers: async () => {
    const res = await fetch(`${API_URL}/users`, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Failed to fetch users (Status: ${res.status})`);
    return res.json();
  },

  updateUser: async (id, data) => {
    const res = await fetch(`${API_URL}/users/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`Failed to update user (Status: ${res.status})`);
    return res.json();
  },

  addAarti: async (data) => {
    const res = await fetch(`${API_URL}/aarti`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`Failed to add aarti (Status: ${res.status})`);
    return res.json();
  },

  addEvent: async (data) => {
    const res = await fetch(`${API_URL}/events`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`Failed to add event (Status: ${res.status})`);
    return res.json();
  },

  uploadTempleMedia: async (id, file) => {

    const formData = new FormData();
    formData.append('image', file);
    
    const headers = getHeaders();
    delete headers['Content-Type'];

    const res = await fetch(`${API_URL}/temples/${id}/media`, {
      method: 'POST',
      headers,
      body: formData
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to upload media (Status: ${res.status})`);
    }
    return res.json();
  }

};
