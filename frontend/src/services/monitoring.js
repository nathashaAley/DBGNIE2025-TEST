import api from './api';

export const monitoringAPI = {
  // Fetch CPU utilization for a specific database instance
  getCpuUtilization: async (databaseId, timeRange = '1h') => {
    try {
      const response = await api.get(`/api/monitoring/cpu/${databaseId}`, {
        params: { timeRange }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching CPU utilization:', error);
      throw error;
    }
  },

  // Fetch memory utilization
  getMemoryUtilization: async (databaseId, timeRange = '1h') => {
    try {
      const response = await api.get(`/api/monitoring/memory/${databaseId}`, {
        params: { timeRange }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching memory utilization:', error);
      throw error;
    }
  },

  // Fetch disk space utilization
  getDiskUtilization: async (databaseId) => {
    try {
      const response = await api.get(`/api/monitoring/disk/${databaseId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching disk utilization:', error);
      throw error;
    }
  },

  // Fetch database performance metrics
  getPerformanceMetrics: async (databaseId, timeRange = '1h') => {
    try {
      const response = await api.get(`/api/monitoring/performance/${databaseId}`, {
        params: { timeRange }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching performance metrics:', error);
      throw error;
    }
  },

  // Fetch real-time system status
  getSystemStatus: async (databaseId) => {
    try {
      const response = await api.get(`/api/monitoring/status/${databaseId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching system status:', error);
      throw error;
    }
  }
};

export default monitoringAPI;