export const formatBytes = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const formatPercentage = (value, total) => {
  if (total === 0) return '0%';
  return ((value / total) * 100).toFixed(1) + '%';
};

export const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'online':
    case 'active':
    case 'healthy':
      return '#10b981';
    case 'warning':
    case 'high':
      return '#f59e0b';
    case 'critical':
    case 'error':
    case 'offline':
      return '#ef4444';
    default:
      return '#6b7280';
  }
};

export const getUpdateTypeColor = (type) => {
  switch (type?.toLowerCase()) {
    case 'maintenance':
      return {
        background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
        color: '#92400e',
        border: '1px solid #f59e0b'
      };
    case 'outage':
      return {
        background: 'linear-gradient(135deg, #fecaca, #fca5a5)',
        color: '#991b1b',
        border: '1px solid #ef4444'
      };
    case 'info':
      return {
        background: 'linear-gradient(135deg, #dbeafe, #bfdbfe)',
        color: '#1e40af',
        border: '1px solid #3b82f6'
      };
    case 'resolved':
      return {
        background: 'linear-gradient(135deg, #d1fae5, #a7f3d0)',
        color: '#065f46',
        border: '1px solid #10b981'
      };
    default:
      return {
        background: '#f3f4f6',
        color: '#374151',
        border: '1px solid #d1d5db'
      };
  }
};

export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

export const formatTimestamp = (timestamp) => {
  if (!timestamp) return 'N/A';
  return new Date(timestamp).toLocaleString();
};

export const calculateUsagePercentage = (used, total) => {
  if (!total || total === 0) return 0;
  return Math.round((used / total) * 100);
};

export const validateConnection = (config) => {
  const required = ['hostname', 'port', 'service_name'];
  const missing = required.filter(field => !config[field]);
  
  if (missing.length > 0) {
    return {
      valid: false,
      error: `Missing required fields: ${missing.join(', ')}`
    };
  }
  
  return { valid: true };
};

export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
};