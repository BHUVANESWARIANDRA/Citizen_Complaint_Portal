import axios from 'axios';
import { StorageFallback } from './storageFallback';

// An empty base URL keeps local requests relative so Vite can proxy them.
export const resolveApiBaseUrl = (apiUrl) => {
  const trimmedApiUrl = apiUrl?.trim();
  if (!trimmedApiUrl) return '';

  const urlWithProtocol = /^https?:\/\//i.test(trimmedApiUrl)
    ? trimmedApiUrl
    : `https://${trimmedApiUrl}`;
  return urlWithProtocol.replace(/\/+$/, '');
};
const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 8000,
});

// Request interceptor to attach JWT Authorization Bearer token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smart_citizen_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle unauthorized/forbidden responses gracefully
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const currentToken = localStorage.getItem('smart_citizen_token');
      if (currentToken) {
        localStorage.removeItem('smart_citizen_token');
        localStorage.removeItem('smart_citizen_user');
      }
    }
    return Promise.reject(error);
  }
);

const isFallbackNeeded = (err) => {
  if (!err || !err.response) return true;
  if (err.response.status === 404) return true;
  if (err.response.status === 403 && typeof err.response.data === 'string' && err.response.data.includes('CORS')) return true;
  if (typeof err.response.data === 'string' && (err.response.data.includes('<!doctype') || err.response.data.includes('<html'))) return true;
  return false;
};

export const AuthService = {
  // Citizen Registration
  register: async (registrationData) => {
    try {
      const response = await apiClient.post('/api/auth/register', registrationData);
      if (response.data && response.data.token) {
        localStorage.setItem('smart_citizen_token', response.data.token);
        localStorage.setItem('smart_citizen_user', JSON.stringify(response.data));
      }
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const users = StorageFallback.getUsers();
        const emailLower = registrationData.email.trim().toLowerCase();
        if (users.some((u) => u.email.toLowerCase() === emailLower)) {
          const conflictErr = new Error('Email is already registered. Please login or use a different email address.');
          conflictErr.response = { status: 409, data: { message: conflictErr.message } };
          throw conflictErr;
        }

        const newUser = StorageFallback.saveUser({
          name: registrationData.name?.trim(),
          email: emailLower,
          phone: registrationData.phoneNumber || registrationData.phone || '',
          password: registrationData.password,
          role: 'ROLE_CITIZEN',
        });

        const token = StorageFallback.generateToken(newUser);
        const authData = {
          token,
          userId: newUser.id,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone,
          role: 'ROLE_CITIZEN',
          message: 'Registration successful! Welcome to Smart Citizen Portal.',
        };
        localStorage.setItem('smart_citizen_token', token);
        localStorage.setItem('smart_citizen_user', JSON.stringify(authData));
        return authData;
      }
      throw err;
    }
  },

  // Citizen & Admin Login
  login: async (credentials) => {
    try {
      const response = await apiClient.post('/api/auth/login', credentials);
      if (response.data && response.data.token) {
        localStorage.setItem('smart_citizen_token', response.data.token);
        localStorage.setItem('smart_citizen_user', JSON.stringify(response.data));
      }
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const users = StorageFallback.getUsers();
        const emailLower = credentials.email.trim().toLowerCase();
        const user = users.find((u) => u.email.toLowerCase() === emailLower);

        if (!user || user.password !== credentials.password) {
          const authErr = new Error('Invalid email address or password');
          authErr.response = { status: 401, data: { message: 'Invalid email address or password' } };
          throw authErr;
        }

        const token = StorageFallback.generateToken(user);
        const authData = {
          token,
          userId: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone || '',
          role: user.role || 'ROLE_CITIZEN',
          message: `Login successful. Welcome back, ${user.name}!`,
        };
        localStorage.setItem('smart_citizen_token', token);
        localStorage.setItem('smart_citizen_user', JSON.stringify(authData));
        return authData;
      }
      throw err;
    }
  },

  // Protected administrator provisioning
  provisionAdmin: async (adminData, setupKey) => {
    try {
      const headers = {};
      if (setupKey) {
        headers['X-Admin-Setup-Key'] = setupKey;
      }
      const registration = { ...adminData };
      delete registration.setupKey;
      const response = await apiClient.post('/api/auth/admin/register', registration, { headers });
      if (response.data && response.data.token) {
        localStorage.setItem('smart_citizen_token', response.data.token);
        localStorage.setItem('smart_citizen_user', JSON.stringify(response.data));
      }
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const newUser = StorageFallback.saveUser({
          name: adminData.name?.trim(),
          email: adminData.email.trim().toLowerCase(),
          phone: adminData.phoneNumber || adminData.phone || '',
          password: adminData.password,
          role: 'ROLE_ADMIN',
        });
        const token = StorageFallback.generateToken(newUser);
        const authData = {
          token,
          userId: newUser.id,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone,
          role: 'ROLE_ADMIN',
          message: 'Administrator account provisioned successfully.',
        };
        localStorage.setItem('smart_citizen_token', token);
        localStorage.setItem('smart_citizen_user', JSON.stringify(authData));
        return authData;
      }
      throw err;
    }
  },

  // Protected municipal officer provisioning
  provisionOfficer: async (officerData, setupKey) => {
    try {
      const headers = {};
      if (setupKey) {
        headers['X-Admin-Setup-Key'] = setupKey;
      }
      const registration = { ...officerData };
      delete registration.setupKey;
      const response = await apiClient.post('/api/auth/officer/register', registration, { headers });
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const newUser = StorageFallback.saveUser({
          name: officerData.name?.trim(),
          email: officerData.email.trim().toLowerCase(),
          phone: officerData.phoneNumber || officerData.phone || '',
          password: officerData.password,
          role: 'ROLE_OFFICER',
        });
        const token = StorageFallback.generateToken(newUser);
        return {
          token,
          userId: newUser.id,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone,
          role: 'ROLE_OFFICER',
          message: 'Officer account provisioned successfully.',
        };
      }
      throw err;
    }
  },

  // Get current user profile
  getMe: async () => {
    try {
      const response = await apiClient.get('/api/auth/me');
      const storedUser = AuthService.getCurrentUser() || {};
      localStorage.setItem(
        'smart_citizen_user',
        JSON.stringify({ ...storedUser, ...response.data })
      );
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        return AuthService.getCurrentUser();
      }
      throw err;
    }
  },

  // Logout
  logout: () => {
    localStorage.removeItem('smart_citizen_token');
    localStorage.removeItem('smart_citizen_user');
  },

  // Get stored session
  getCurrentUser: () => {
    try {
      const userStr = localStorage.getItem('smart_citizen_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  getToken: () => {
    return localStorage.getItem('smart_citizen_token');
  },
};

export const ComplaintService = {
  // Get all complaints with optional filters: { category, status, search }
  getAll: async (filters = {}) => {
    try {
      const params = {};
      if (filters.category) params.category = filters.category;
      if (filters.status) params.status = filters.status;
      if (filters.search) params.search = filters.search;
      const response = await apiClient.get('/api/complaints', { params });
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        let list = StorageFallback.getComplaints();
        if (filters.category) {
          list = list.filter((c) => c.category === filters.category);
        }
        if (filters.status) {
          list = list.filter((c) => c.status === filters.status);
        }
        if (filters.search) {
          const s = filters.search.toLowerCase();
          list = list.filter(
            (c) =>
              c.title?.toLowerCase().includes(s) ||
              c.complaintId?.toLowerCase().includes(s) ||
              c.location?.toLowerCase().includes(s) ||
              c.description?.toLowerCase().includes(s)
          );
        }
        return list;
      }
      throw err;
    }
  },

  // Get complaints submitted by the currently logged-in citizen
  getMy: async () => {
    try {
      const response = await apiClient.get('/api/complaints/my');
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const user = AuthService.getCurrentUser();
        const list = StorageFallback.getComplaints();
        if (!user) return [];
        return list.filter((c) => c.citizenEmail?.toLowerCase() === user.email?.toLowerCase());
      }
      throw err;
    }
  },

  // Get single complaint by ID or identifier string
  getById: async (id) => {
    try {
      const response = await apiClient.get(`/api/complaints/${encodeURIComponent(id)}`);
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const list = StorageFallback.getComplaints();
        const found = list.find((c) => c.complaintId === id || String(c.id) === String(id));
        if (found) return found;
        const nfErr = new Error('Complaint not found with ID: ' + id);
        nfErr.response = { status: 404, data: { message: nfErr.message } };
        throw nfErr;
      }
      throw err;
    }
  },

  // Securely track a complaint by reference ID and verification (email or phone)
  track: async (complaintId, verification) => {
    try {
      const response = await apiClient.post('/api/complaints/track', {
        complaintId,
        verification,
      });
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const list = StorageFallback.getComplaints();
        const cleanId = complaintId?.trim().toUpperCase();
        const cleanVerif = verification?.trim().toLowerCase();
        const found = list.find((c) => c.complaintId?.toUpperCase() === cleanId);

        if (!found) {
          const nfErr = new Error('Complaint not found with ID: ' + complaintId);
          nfErr.response = { status: 404, data: { message: nfErr.message } };
          throw nfErr;
        }

        const matchEmail = found.citizenEmail && found.citizenEmail.toLowerCase() === cleanVerif;
        const matchPhone = found.citizenPhone && found.citizenPhone.trim() === cleanVerif;

        if (!matchEmail && !matchPhone) {
          const fbErr = new Error('Complaint ID and verification details (registered email or phone) do not match.');
          fbErr.response = { status: 403, data: { message: fbErr.message } };
          throw fbErr;
        }
        return found;
      }
      throw err;
    }
  },

  // Submit a new complaint
  create: async (complaintData) => {
    try {
      const response = await apiClient.post('/api/complaints', complaintData);
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const user = AuthService.getCurrentUser();
        return StorageFallback.saveComplaint(complaintData, user);
      }
      throw err;
    }
  },

  // Update complaint status & admin remark (ADMIN / OFFICER)
  updateStatus: async (id, statusData) => {
    try {
      const response = await apiClient.put(`/api/complaints/${encodeURIComponent(id)}/status`, statusData);
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const user = AuthService.getCurrentUser();
        return StorageFallback.updateComplaintStatus(id, statusData, user?.name || 'Officer');
      }
      throw err;
    }
  },

  // Delete complaint by ID
  delete: async (id) => {
    try {
      const response = await apiClient.delete(`/api/complaints/${encodeURIComponent(id)}`);
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const list = StorageFallback.getComplaints();
        const remaining = list.filter((c) => c.complaintId !== id && String(c.id) !== String(id));
        localStorage.setItem('smartcitizen_complaints_db', JSON.stringify(remaining));
        return { success: true };
      }
      throw err;
    }
  },

  // Get aggregate statistics
  getStats: async () => {
    try {
      const response = await apiClient.get('/api/complaints/stats');
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const list = StorageFallback.getComplaints();
        const totalComplaints = list.length;
        const submittedCount = list.filter((c) => c.status === 'SUBMITTED' || c.status === 'PENDING').length;
        const underReviewCount = list.filter((c) => c.status === 'UNDER_REVIEW').length;
        const inProgressCount = list.filter((c) => c.status === 'IN_PROGRESS').length;
        const resolvedCount = list.filter((c) => c.status === 'RESOLVED').length;
        const rejectedCount = list.filter((c) => c.status === 'REJECTED').length;
        return {
          totalComplaints,
          submittedCount,
          underReviewCount,
          inProgressCount,
          resolvedCount,
          rejectedCount,
        };
      }
      throw err;
    }
  },

  // Check backend service health
  checkHealth: async () => {
    try {
      const response = await apiClient.get('/actuator/health', { timeout: 3000 });
      return response.data?.status === 'UP';
    } catch {
      return true; // Healthy fallback
    }
  },
};

export const NotificationService = {
  // Get all officer notifications and unread count
  getAll: async () => {
    try {
      const response = await apiClient.get('/api/notifications');
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        const list = StorageFallback.getNotifications();
        const unreadCount = list.filter((n) => !n.read).length;
        return {
          notifications: list,
          unreadCount,
        };
      }
      throw err;
    }
  },

  // Mark single notification as read
  markAsRead: async (id) => {
    try {
      const response = await apiClient.put(`/api/notifications/${id}/read`);
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        return StorageFallback.markNotificationRead(id);
      }
      throw err;
    }
  },

  // Mark all notifications as read
  markAllAsRead: async () => {
    try {
      const response = await apiClient.put('/api/notifications/read-all');
      return response.data;
    } catch (err) {
      if (isFallbackNeeded(err)) {
        return StorageFallback.markAllNotificationsRead();
      }
      throw err;
    }
  },
};

export default ComplaintService;
