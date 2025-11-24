import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

// Performance optimizations: cache and request deduplication
const requestCache = new Map();
const requestQueue = new Map();
const CACHE_DURATION = 30000; // 30 seconds

// Create axios instance with optimized configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Create a special instance for long-running queries (AI analysis, service bounces)
const apiLongRunning = axios.create({
  baseURL: API_BASE_URL,
  timeout: 0, // No timeout - for very long operations like service bounces
  headers: {
    'Content-Type': 'application/json',
  },
});

// Create a special instance for LDT operations with very long timeout
const apiLdt = axios.create({
  baseURL: API_BASE_URL,
  timeout: 600000, // 10 minutes for LDT operations (SSH can take long)
  headers: {
    'Content-Type': 'application/json',
  },
});

// Optimized request interceptor with caching and deduplication
const originalRequest = api.request;
api.request = async function(config) {
  const method = config.method?.toLowerCase() || 'get';
  const requestKey = `${method}-${config.url}-${JSON.stringify(config.data || {})}`;

  // Check cache for GET requests
  if (method === 'get' && requestCache.has(requestKey)) {
    const cached = requestCache.get(requestKey);
    if (Date.now() - cached.timestamp < CACHE_DURATION) {
      return Promise.resolve(cached.data);
    }
    requestCache.delete(requestKey);
  }

  // Prevent duplicate requests
  if (requestQueue.has(requestKey)) {
    return requestQueue.get(requestKey);
  }

  const requestPromise = originalRequest.call(this, config);
  requestQueue.set(requestKey, requestPromise);

  try {
    const response = await requestPromise;
    
    // Cache GET requests
    if (method === 'get' && response.status === 200) {
      requestCache.set(requestKey, {
        data: response,
        timestamp: Date.now()
      });
    }

    return response;
  } finally {
    requestQueue.delete(requestKey);
  }
};

// Optimized request interceptor to add auth token (reduced logging for performance)
api.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('accessToken');
      
      // Only log in development mode for performance
      if (process.env.NODE_ENV === 'development') {
        console.log('API Request:', config.method?.toUpperCase(), config.url, token ? '✓ Token' : '✗ No Token');
      }
      
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else {
        delete config.headers.Authorization;
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('API Interceptor error:', error);
      }
    }
    
    return config;
  },
  (error) => {
    if (process.env.NODE_ENV === 'development') {
      console.error('API Request error:', error);
    }
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
const responseInterceptor = (response) => response;
const errorHandler = async (error) => {
  const originalRequest = error.config;
  
  if (error.response?.status === 401 && !originalRequest._retry) {
    originalRequest._retry = true;
    
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        const response = await axios.post(`${API_BASE_URL}/api/auth/token/refresh/`, {
          refresh: refreshToken,
        });
        
        const newAccessToken = response.data.access;
        localStorage.setItem('accessToken', newAccessToken);
        
        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      }
    } catch (refreshError) {
      // Refresh token is invalid, redirect to login
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  }
  
  return Promise.reject(error);
};

api.interceptors.response.use(responseInterceptor, errorHandler);

// Add same interceptors to long-running API instance
apiLongRunning.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('accessToken');
      
      if (process.env.NODE_ENV === 'development') {
        console.log('Long-running API Request:', config.method?.toUpperCase(), config.url, token ? '✓ Token' : '✗ No Token');
      }
      
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else {
        delete config.headers.Authorization;
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Long-running API Interceptor error:', error);
      }
    }
    
    return config;
  },
  (error) => {
    if (process.env.NODE_ENV === 'development') {
      console.error('Long-running API Request error:', error);
    }
    return Promise.reject(error);
  }
);

apiLongRunning.interceptors.response.use(responseInterceptor, errorHandler);

// Add same interceptors to LDT API instance
apiLdt.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('accessToken');

      if (process.env.NODE_ENV === 'development') {
        console.log('LDT API Request:', config.method?.toUpperCase(), config.url, token ? '✓ Token' : '✗ No Token');
      }

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else {
        delete config.headers.Authorization;
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('LDT API Interceptor error:', error);
      }
    }

    return config;
  },
  (error) => {
    if (process.env.NODE_ENV === 'development') {
      console.error('LDT API Request error:', error);
    }
    return Promise.reject(error);
  }
);

apiLdt.interceptors.response.use(responseInterceptor, errorHandler);

// Utility functions for cache management
api.clearCache = () => {
  requestCache.clear();
  requestQueue.clear();
};

api.getCacheStats = () => ({
  cacheSize: requestCache.size,
  pendingRequests: requestQueue.size
});

// Export regular, long-running, and LDT API instances
export { apiLongRunning, apiLdt };
export default api;