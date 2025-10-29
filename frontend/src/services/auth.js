import api from './api';

class AuthService {
  async login(email, password) {
    try {
      const response = await api.post('/api/auth/login/', {
        email,
        password,
      });
      
      const { access_token, refresh_token, user } = response.data;
      
      // Store tokens and user data
      localStorage.setItem('accessToken', access_token);
      localStorage.setItem('refreshToken', refresh_token);
      localStorage.setItem('user', JSON.stringify(user));
      
      return { success: true, user, message: response.data.message };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.detail || 
                          'Login failed. Please try again.';
      return { success: false, message: errorMessage };
    }
  }
  
  async register(userData) {
    try {
      const response = await api.post('/api/auth/register/', userData);

      const { access_token, refresh_token, user } = response.data;

      // Store tokens and user data
      localStorage.setItem('accessToken', access_token);
      localStorage.setItem('refreshToken', refresh_token);
      localStorage.setItem('user', JSON.stringify(user));

      return { success: true, user, message: response.data.message };
    } catch (error) {
      const errorMessage = error.response?.data?.message ||
                          'Registration failed. Please try again.';
      return { success: false, message: errorMessage, errors: error.response?.data };
    }
  }

  async requestRegistration(userData) {
    try {
      const response = await api.post('/api/auth/registration-request/', userData);
      return { success: true, message: response.data.message || 'Registration request submitted successfully. You will be notified once approved.' };
    } catch (error) {
      const errorMessage = error.response?.data?.message ||
                          'Failed to submit registration request. Please try again.';
      return { success: false, message: errorMessage, errors: error.response?.data };
    }
  }
  
  async logout() {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        await api.post('/api/auth/logout/', {
          refresh_token: refreshToken,
        });
      }
    } catch (error) {
      console.error('Logout error (non-critical):', error);
      // Don't throw error - logout should always succeed locally
    } finally {
      // Clear local storage regardless of API call success
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      // Also clear database connection data on logout
      localStorage.removeItem('connectedDatabase');
      localStorage.removeItem('connectionTimestamps');
      console.log('Local tokens and connection data cleared');
    }
  }
  
  async getCurrentUser() {
    try {
      const response = await api.get('/api/auth/profile/');
      return { success: true, user: response.data };
    } catch (error) {
      return { success: false, message: 'Failed to fetch user profile' };
    }
  }
  
  async updateProfile(userData) {
    try {
      const response = await api.put('/api/auth/profile/update/', userData);
      
      // Update stored user data
      localStorage.setItem('user', JSON.stringify(response.data.user));
      
      return { success: true, user: response.data.user, message: response.data.message };
    } catch (error) {
      return { 
        success: false, 
        message: 'Failed to update profile', 
        errors: error.response?.data 
      };
    }
  }
  
  async changePassword(passwordData) {
    try {
      const response = await api.post('/api/auth/password/change/', passwordData);
      return { success: true, message: response.data.message };
    } catch (error) {
      return { 
        success: false, 
        message: 'Failed to change password', 
        errors: error.response?.data 
      };
    }
  }
  
  async getUserSessions() {
    try {
      const response = await api.get('/api/auth/sessions/');
      return { success: true, sessions: response.data };
    } catch (error) {
      return { success: false, message: 'Failed to fetch sessions' };
    }
  }
  
  isAuthenticated() {
    const token = localStorage.getItem('accessToken');
    const user = localStorage.getItem('user');
    return !!(token && user);
  }
  
  getStoredUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  }
  
  getToken() {
    try {
      const token = localStorage.getItem('accessToken');
      console.log('AuthService getToken - Retrieved token:', token ? 'Token exists' : 'Token is null/empty');
      return token;
    } catch (error) {
      console.error('AuthService getToken - Error accessing localStorage:', error);
      return null;
    }
  }

  async forgotPassword(email) {
    try {
      const response = await api.post('/api/auth/password/forgot/', {
        email,
      });
      return { success: true, message: response.data.message };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 
                          error.response?.data?.message || 
                          'Failed to send password reset email. Please try again.';
      return { success: false, message: errorMessage };
    }
  }

  async resetPassword(token, newPassword, confirmPassword) {
    try {
      const response = await api.post('/api/auth/password/reset/', {
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      return { success: true, message: response.data.message };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 
                          error.response?.data?.message || 
                          'Failed to reset password. Please try again.';
      return { success: false, message: errorMessage };
    }
  }
}

const authService = new AuthService();
export default authService;