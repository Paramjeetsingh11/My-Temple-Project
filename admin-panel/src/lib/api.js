const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const PUBLIC_APP_URL = process.env.NEXT_PUBLIC_PUBLIC_APP_URL || 'http://localhost:8081';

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
        localStorage.removeItem('role');
        // Avoid redirect loop if already on login
        if (!window.location.pathname.startsWith('/auth/')) {
          window.location.href = `${PUBLIC_APP_URL}/login`;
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

const normalizeOptionalCoordinate = (value, label) => {
  if (value === null || value === undefined) return null;

  const normalized = String(value).trim();
  if (!normalized) return null;

  const numberValue = Number(normalized);
  if (!Number.isFinite(numberValue)) {
    throw new Error(`${label} must be a valid number`);
  }

  return numberValue;
};

const normalizeTemplePayload = (data) => ({
  ...data,
  latitude: normalizeOptionalCoordinate(data.latitude, 'Latitude'),
  longitude: normalizeOptionalCoordinate(data.longitude, 'Longitude')
});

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

  getRoleRedirectPath: (role) => {
    switch (role) {
      case 'admin':
      case 'super_admin':
        return '/super-admin/dashboard';
      case 'trustee':
        return '/trustee/dashboard';
      case 'operator':
        return '/operator/dashboard';
      case 'field_verification_officer':
        return '/verifier/assignments';
      default:
        return `${PUBLIC_APP_URL}/login`;
    }
  },

  getStats: () => fetchWithAuth('/stats'),
  getTemples: () => fetchWithAuth('/temples'),
  getMyTemples: () => fetchWithAuth('/temples/my'),
  getApprovals: () => fetchWithAuth('/approvals'),
  getAartis: () => fetchWithAuth('/aarti'),
  getAartiById: (id) => fetchWithAuth(`/aarti/${id}`),
  getAartisByTemple: (templeId) => fetchWithAuth(`/aarti/temple/${templeId}`),
  getEvents: (templeId) => fetchWithAuth(`/events/${templeId}`),
  
  createTemple: (data) => fetchWithAuth('/temples', {
    method: 'POST',
    body: JSON.stringify(normalizeTemplePayload(data))
  }),

  updateTemple: (id, data) => fetchWithAuth(`/temples/${id}`, {
    method: 'PUT',
    body: JSON.stringify(normalizeTemplePayload(data))
  }),

  submitTemple: (id) => fetchWithAuth(`/temples/${id}/submit`, {
    method: 'PATCH'
  }),

  approveTemple: (id) => fetchWithAuth(`/temples/${id}/approve`, {
    method: 'PATCH'
  }),

  suspendTemple: (id) => fetchWithAuth(`/temples/${id}/suspend`, {
    method: 'PATCH'
  }),

  archiveTemple: (id) => fetchWithAuth(`/temples/${id}/archive`, {
    method: 'PATCH'
  }),

  reactivateTemple: (id) => fetchWithAuth(`/temples/${id}/reactivate`, {
    method: 'PATCH'
  }),

  transferTemple: (id, newOwnerTrusteeId) => fetchWithAuth(`/temples/${id}/transfer`, {
    method: 'PATCH',
    body: JSON.stringify({ new_owner_trustee_id: newOwnerTrusteeId })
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

  // R2 Trustee-owned operator management
  getTrusteeTemples: () => fetchWithAuth('/trustee/temples'),
  getTrusteeOperators: () => fetchWithAuth('/trustee/operators'),
  getAvailableOperators: () => fetchWithAuth('/trustee/available-operators'),
  assignTrusteeOperator: (data) => fetchWithAuth('/trustee/operators', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  removeTrusteeOperator: (id) => fetchWithAuth(`/trustee/operators/${id}`, {
    method: 'DELETE'
  }),
  suspendTrusteeOperator: (id) => fetchWithAuth(`/trustee/operators/${id}/suspend`, {
    method: 'PATCH'
  }),
  reactivateTrusteeOperator: (id) => fetchWithAuth(`/trustee/operators/${id}/reactivate`, {
    method: 'PATCH'
  }),
  getOperatorTemples: () => fetchWithAuth('/operator/temples'),
  getPlatformAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''))
    ).toString();
    return fetchWithAuth(`/super-admin/audit-logs${qs ? '?' + qs : ''}`);
  },

  getVerificationOfficers: () => fetchWithAuth('/verifications/officers'),
  createVerificationOfficer: (data) => fetchWithAuth('/verifications/officers', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  setVerificationOfficerStatus: (userId, status) => fetchWithAuth(`/verifications/officers/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  }),
  getVerificationRequests: () => fetchWithAuth('/verifications'),
  getUnverifiedTemples: () => fetchWithAuth('/verifications/unverified-temples'),
  createVerificationRequest: (templeId) => fetchWithAuth('/verifications', {
    method: 'POST',
    body: JSON.stringify({ temple_id: templeId })
  }),
  assignVerificationRequest: (id, officerId) => fetchWithAuth(`/verifications/${id}/assign`, {
    method: 'POST',
    body: JSON.stringify({ officer_id: officerId })
  }),
  approveVerificationRequest: (id, notes) => fetchWithAuth(`/verifications/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ notes })
  }),
  rejectVerificationRequest: (id, reason) => fetchWithAuth(`/verifications/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),
  requestVerificationCorrection: (id, reason) => fetchWithAuth(`/verifications/${id}/correction`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),
  getMyVerificationAssignments: () => fetchWithAuth('/verifications/my-assignments'),
  getVerificationDetails: (id) => fetchWithAuth(`/verifications/${id}`),
  submitVerificationReport: (id, data) => fetchWithAuth(`/verifications/${id}/report`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  uploadVerificationPhotos: (id, files, metadata = {}) => {
    const formData = new FormData();
    Array.from(files || []).forEach((file) => formData.append('photos', file));
    Object.entries(metadata || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        formData.append(key, String(value));
      }
    });
    return fetchWithAuth(`/verifications/${id}/photos`, {
      method: 'POST',
      body: formData
    });
  },
  getTrusteeVerificationStatus: () => fetchWithAuth('/verifications/status'),
  respondToVerificationCorrection: (id, response) => fetchWithAuth(`/verifications/${id}/corrections`, {
    method: 'POST',
    body: JSON.stringify({ response })
  }),

  // Trustee onboarding
  submitTrusteeApplication: (data) => fetchWithAuth('/trustee/apply', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  getTrusteeApplications: () => fetchWithAuth('/super-admin/trustee-applications'),
  approveTrusteeApplication: (id) => fetchWithAuth(`/super-admin/trustee-applications/${id}/approve`, {
    method: 'PATCH'
  }),
  rejectTrusteeApplication: (id, reason) => fetchWithAuth(`/super-admin/trustee-applications/${id}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ reason })
  }),
  suspendTrusteeApplication: (id) => fetchWithAuth(`/super-admin/trustee-applications/${id}/suspend`, {
    method: 'PATCH'
  }),
  reactivateTrusteeApplication: (id) => fetchWithAuth(`/super-admin/trustee-applications/${id}/reactivate`, {
    method: 'PATCH'
  }),
  reviewTrusteeApplication: (id, data) => fetchWithAuth(`/trustee-applications/${id}/review`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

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

  updateEvent: (id, data) => fetchWithAuth(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  submitEventDraft: (id) => fetchWithAuth(`/events/${id}/submit`, {
    method: 'POST'
  }),

  withdrawEventDraft: (id) => fetchWithAuth(`/events/${id}/withdraw`, {
    method: 'PATCH'
  }),

  resubmitEventDraft: (id, data) => fetchWithAuth(`/events/${id}/resubmit`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  approveEventDraft: (id, notes) => fetchWithAuth(`/events/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ notes })
  }),

  rejectEventDraft: (id, reason) => fetchWithAuth(`/events/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),

  getMyEventDrafts: () => fetchWithAuth('/events/drafts/my'),
  getEventReviewQueue: () => fetchWithAuth('/events/review/queue'),
  compareEventDraft: (id) => fetchWithAuth(`/events/drafts/${id}/compare`),
  getEventHistory: (id) => fetchWithAuth(`/events/${id}/history`),
  getEventVersions: (id) => fetchWithAuth(`/events/${id}/versions`),
  getPublishedContent: () => fetchWithAuth('/published-content'),
  getNotifications: (type) => fetchWithAuth(`/notifications${type ? `?type=${encodeURIComponent(type)}` : ''}`),
  getNotificationUnreadCount: () => fetchWithAuth('/notifications/unread-count'),
  markNotificationRead: (id) => fetchWithAuth(`/notifications/${id}/read`, {
    method: 'PATCH'
  }),
  markNotificationUnread: (id) => fetchWithAuth(`/notifications/${id}/unread`, {
    method: 'PATCH'
  }),
  markAllNotificationsRead: () => fetchWithAuth('/notifications/read-all', {
    method: 'PATCH'
  }),
  deleteNotification: (id) => fetchWithAuth(`/notifications/${id}`, {
    method: 'DELETE'
  }),

  createMediaDraft: (data) => fetchWithAuth('/media', {
    method: 'POST',
    body: data instanceof FormData ? data : JSON.stringify(data)
  }),
  updateMediaDraft: (id, data) => fetchWithAuth(`/media/${id}`, {
    method: 'PUT',
    body: data instanceof FormData ? data : JSON.stringify(data)
  }),
  submitMediaDraft: (id) => fetchWithAuth(`/media/${id}/submit`, {
    method: 'POST'
  }),
  withdrawMediaDraft: (id) => fetchWithAuth(`/media/${id}/withdraw`, {
    method: 'PATCH'
  }),
  resubmitMediaDraft: (id, data) => fetchWithAuth(`/media/${id}/resubmit`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  approveMediaDraft: (id, notes) => fetchWithAuth(`/media/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ notes })
  }),
  rejectMediaDraft: (id, reason) => fetchWithAuth(`/media/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),
  getMyMediaDrafts: () => fetchWithAuth('/media/drafts/my'),
  getMediaReviewQueue: () => fetchWithAuth('/media/review/queue'),
  getPublishedMedia: () => fetchWithAuth('/media/published'),
  compareMediaDraft: (id) => fetchWithAuth(`/media/${id}/compare`),
  getMediaHistory: (id) => fetchWithAuth(`/media/${id}/history`),
  getMediaVersions: (id) => fetchWithAuth(`/media/${id}/versions`),
  getMediaComments: (id) => fetchWithAuth(`/media/${id}/comments`),

  uploadTempleMedia: (id, file) => {
    const formData = new FormData();
    formData.append('image', file);
    return fetchWithAuth(`/temples/${id}/media`, {
      method: 'POST',
      body: formData
    });
  },

  // Enterprise Workflow (Phase 4A)
  submitWorkflowRequest: (data) => fetchWithAuth('/content-submissions', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  getMyWorkflowRequests: () => fetchWithAuth('/content-submissions/mine'),
  getWorkflowReviewQueue: () => fetchWithAuth('/content-submissions/review-queue'),
  getAllWorkflowRequests: () => fetchWithAuth('/content-submissions/all'),
  getWorkflowAuditLog: () => fetchWithAuth('/content-submissions/audit-log'),

  trusteeApproveWorkflow: (id, remarks) => fetchWithAuth(`/content-submissions/${id}/approve-publish`, {
    method: 'PUT',
    body: JSON.stringify({ remarks })
  }),

  trusteeRejectWorkflow: (id, reason) => fetchWithAuth(`/content-submissions/${id}/reject`, {
    method: 'PUT',
    body: JSON.stringify({ reason })
  }),

  withdrawWorkflowRequest: (id) => fetchWithAuth(`/content-submissions/${id}/withdraw`, {
    method: 'PATCH'
  }),

  resubmitWorkflowRequest: (id, payload_json) => fetchWithAuth(`/content-submissions/${id}/resubmit`, {
    method: 'POST',
    body: JSON.stringify({ payload_json })
  }),

  addWorkflowComment: (id, comment) => fetchWithAuth(`/content-submissions/${id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ comment })
  }),

  getWorkflowHistory: (id) => fetchWithAuth(`/content-submissions/${id}/history`),

  getPlatformAuditLog: () => fetchWithAuth('/content-submissions/audit-log')
  ,

  // Phase 6 Temple Content Governance
  createTempleContentDraft: (data) => fetchWithAuth('/temple-content/drafts', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateTempleContentDraft: (id, data) => fetchWithAuth(`/temple-content/drafts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  submitTempleContentDraft: (id) => fetchWithAuth(`/temple-content/drafts/${id}/submit`, {
    method: 'POST'
  }),
  withdrawTempleContentDraft: (id) => fetchWithAuth(`/temple-content/drafts/${id}/withdraw`, {
    method: 'PATCH'
  }),
  resubmitTempleContentDraft: (id, data) => fetchWithAuth(`/temple-content/drafts/${id}/resubmit`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  approveTempleContentDraft: (id, notes) => fetchWithAuth(`/temple-content/drafts/${id}/approve`, {
    method: 'PUT',
    body: JSON.stringify({ notes })
  }),
  rejectTempleContentDraft: (id, reason) => fetchWithAuth(`/temple-content/drafts/${id}/reject`, {
    method: 'PUT',
    body: JSON.stringify({ reason })
  }),
  getMyTempleContentDrafts: () => fetchWithAuth('/temple-content/drafts/mine'),
  getTempleContentReviewQueue: () => fetchWithAuth('/temple-content/review-queue'),
  compareTempleContentDraft: (id) => fetchWithAuth(`/temple-content/drafts/${id}/compare`),
  addTempleContentComment: (id, comment) => fetchWithAuth(`/temple-content/drafts/${id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ comment })
  }),
  getTempleContentDraftWorkflowHistory: (id) => fetchWithAuth(`/temple-content/drafts/${id}/workflow-history`),
  getTempleContentHistory: (templeId) => fetchWithAuth(`/temple-content/history/${templeId}`),
  getTempleContentVersions: (templeId) => fetchWithAuth(`/temple-content/versions/${templeId}`),
  compareTempleContentVersions: (templeId, from, to) => fetchWithAuth(`/temple-content/versions/${templeId}/compare?from=${from}&to=${to}`),

  // ============================================
  // Phase 7 — Aarti Governance
  // ============================================
  createAartiDraft: (data) => fetchWithAuth('/aarti', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateAartiDraft: (id, data) => fetchWithAuth(`/aarti/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  submitAartiDraft: (id) => fetchWithAuth(`/aarti/${id}/submit`, {
    method: 'POST'
  }),
  withdrawAartiDraft: (id) => fetchWithAuth(`/aarti/${id}/withdraw`, {
    method: 'PATCH'
  }),
  resubmitAartiDraft: (id, data) => fetchWithAuth(`/aarti/${id}/resubmit`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  approveAartiDraft: (id, notes) => fetchWithAuth(`/aarti/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ notes })
  }),
  rejectAartiDraft: (id, reason) => fetchWithAuth(`/aarti/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),
  getMyAartiDrafts: () => fetchWithAuth('/aarti/drafts/my'),
  getAartiReviewQueue: () => fetchWithAuth('/aarti/review/queue'),
  getAartiHistory: (id) => fetchWithAuth(`/aarti/${id}/history`),
  getAartiVersions: (id) => fetchWithAuth(`/aarti/${id}/versions`)
};
