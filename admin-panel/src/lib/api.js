const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

/**
 * Standardized fetch wrapper that handles:
 * 1. Authorization headers
 * 2. 401 Unauthorized globally
 * 3. Consistent response handling
 */
const fetchWithAuth = async (endpoint, options = {}) => {
  if (!API_URL) {
    console.error("[API ERROR] NEXT_PUBLIC_API_URL is undefined!");
  }

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };

  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  // Ensure leading slash for endpoint
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = endpoint.startsWith('http') ? endpoint : `${API_URL}${path}`;
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`[API REQUEST] ${options.method || 'GET'} ${url}`, { hasToken: !!token });
  }

  try {
    const res = await fetch(url, { ...options, headers });
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API RESPONSE] ${res.status} ${url}`);
    }

    // Global 401 Handling: Auto-logout and redirect
    if (res.status === 401) {
      console.warn('[AUTH] Unauthorized access (401). Clearing session...');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        // Avoid redirect loop if already on login
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
      throw new Error('Unauthorized');
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMsg = data.error || data.message || `API Error (Status: ${res.status})`;
      throw new Error(errorMsg);
    }

    // Standardized Response Handling: Return data.data if it exists, otherwise the whole object
    return data.success && data.data !== undefined ? data.data : data;
  } catch (error) {
    if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
      console.error(`[API NETWORK ERROR] Could not connect to ${url}. Is the backend running?`);
      throw new Error('Network error: Unable to connect to the server. Please check if the backend is running.');
    }
    
    console.error(`[API ERROR] ${endpoint}:`, error.message);
    throw error;
  }
};

export const api = {
  login: async (email, password) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, isAdmin: true })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Login failed');
    return data;
  },

  getStats: () => fetchWithAuth('/stats'),
  getTemples: () => fetchWithAuth('/temples'),
  getApprovals: () => fetchWithAuth('/approvals'),
  getAartis: () => fetchWithAuth('/aarti'),
  getAartiById: (id) => fetchWithAuth(`/aarti/${id}`),
  getAartisByTemple: (templeId) => fetchWithAuth(`/aarti/temple/${templeId}`),
  getEvents: (templeId) => fetchWithAuth(`/events/${templeId}`),
  
  createTemple: (data) => fetchWithAuth('/temples', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  updateTemple: (id, data) => fetchWithAuth(`/temples/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  approveUpdate: (id) => fetchWithAuth(`/approvals/${id}/approve`, {
    method: 'POST'
  }),

  rejectUpdate: (id) => fetchWithAuth(`/approvals/${id}/reject`, {
    method: 'POST'
  }),

  createApproval: (data) => fetchWithAuth('/approvals', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  getBookings: () => fetchWithAuth('/bookings'),
  getDonations: () => fetchWithAuth('/donations'),
  getUsers: () => fetchWithAuth('/users'),

  updateUser: (id, data) => fetchWithAuth(`/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // Assignments
  getAssignments: () => fetchWithAuth('/assignments'),
  createAssignment: (data) => fetchWithAuth('/assignments', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  removeAssignment: (id) => fetchWithAuth(`/assignments/${id}`, {
    method: 'DELETE'
  }),
  getMyAssignments: () => fetchWithAuth('/assignments/my'),

  addAarti: (data) => fetchWithAuth('/aarti', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  updateAarti: (id, data) => fetchWithAuth(`/aarti/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  deleteAarti: (id) => fetchWithAuth(`/aarti/${id}`, {
    method: 'DELETE'
  }),

  addEvent: (data) => fetchWithAuth('/events', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  uploadTempleMedia: (id, file) => {
    const formData = new FormData();
    formData.append('image', file);
    return fetchWithAuth(`/temples/${id}/media`, {
      method: 'POST',
      body: formData
    });
  },

  // Enterprise Workflow (Phase 4A)
  submitWorkflowRequest: (data) => fetchWithAuth('/workflow/request', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  getMyWorkflowRequests: () => fetchWithAuth('/workflow/my-requests'),
  getWorkflowReviewQueue: () => fetchWithAuth('/workflow/review-queue'),
  getAllWorkflowRequests: () => fetchWithAuth('/workflow/all'),
  getWorkflowAuditLog: () => fetchWithAuth('/workflow/audit-log'),

  trusteeApproveWorkflow: (id, remarks) => fetchWithAuth(`/workflow/trustee-approve/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ remarks })
  }),

  trusteeRejectWorkflow: (id, reason) => fetchWithAuth(`/workflow/trustee-reject/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ reason })
  }),

  adminApproveWorkflow: (id, remarks) => fetchWithAuth(`/workflow/admin-approve/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ remarks })
  }),

  adminRejectWorkflow: (id, reason) => fetchWithAuth(`/workflow/admin-reject/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ reason })
  }),

  publishWorkflow: (id) => fetchWithAuth(`/workflow/publish/${id}`, {
    method: 'PUT'
  })
};
