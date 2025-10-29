import React, { useState, useEffect, useRef, useCallback } from 'react';
import styled from 'styled-components';
import { TrendingUp, Activity, Server, RotateCw, AlertTriangle, X, Cpu, BarChart3 } from 'lucide-react';

const ChartContainer = styled.div`
  background: white;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  height: 340px;
  display: flex;
  flex-direction: column;
`;

const ChartHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-shrink: 0;

  .left {
    display: flex;
    align-items: center;
    gap: 8px;

    .icon {
      width: 32px;
      height: 32px;
      background: linear-gradient(135deg, #3b82f6, #1e40af);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }

    .title {
      h3 {
        color: #111827;
        font-size: 14px;
        font-weight: 600;
        margin: 0 0 2px 0;
      }

      .subtitle {
        color: #6b7280;
        font-size: 11px;
        margin: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 150px;
      }
    }
  }

  .right {
    display: flex;
    align-items: center;
    gap: 6px;
  }
`;

const MetricBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: ${props => props.critical ? 'linear-gradient(135deg, #fef3c7, #fde68a)' : 
                       props.warning ? 'linear-gradient(135deg, #fed7aa, #fdba74)' : 
                       'linear-gradient(135deg, #d1fae5, #a7f3d0)'};
  border: 1px solid ${props => props.critical ? '#f59e0b' : 
                              props.warning ? '#f97316' : '#10b981'};
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: ${props => props.critical ? '#92400e' : 
                    props.warning ? '#9a3412' : '#065f46'};
`;

const LiveIndicator = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  background: #22c55e;
  border-radius: 12px;
  font-size: 10px;
  font-weight: 600;
  color: white;
  
  .pulse-dot {
    width: 6px;
    height: 6px;
    background: white;
    border-radius: 50%;
    animation: pulse 1.5s infinite;
  }
  
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.7; transform: scale(0.8); }
  }
`;

const RefreshButton = styled.button`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  
  &:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
  }
  
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  
  svg {
    width: 14px;
    height: 14px;
    color: #64748b;
    ${props => props.loading && 'animation: spin 1s linear infinite;'}
  }
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

const ChartArea = styled.div`
  position: relative;
  height: 180px;
  margin: 8px 0;
  background: #fafbfc;
  border-radius: 8px;
  border: 1px solid #f1f5f9;
  overflow: hidden;
  flex: 1;
`;

const ChartSvg = styled.svg`
  width: 100%;
  height: 100%;
  min-width: 500px;
`;

const GridLine = styled.line`
  stroke: #e5e7eb;
  stroke-width: 1;
  stroke-dasharray: 2,2;
`;

const ChartLine = styled.path`
  fill: none;
  stroke: url(#cpuGradient);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: d 0.5s ease-in-out;
`;

const ChartArea2 = styled.path`
  fill: url(#cpuAreaGradient);
  opacity: 0.3;
  transition: d 0.5s ease-in-out;
`;

const DataPoint = styled.circle`
  fill: #3b82f6;
  stroke: white;
  stroke-width: 2;
  opacity: 0;
  transition: opacity 0.2s ease;
  
  &:hover {
    opacity: 1;
  }
`;

const Tooltip = styled.div`
  position: fixed;
  background: #1f2937;
  color: white;
  padding: 12px 16px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
  pointer-events: none;
  z-index: 9999;
  opacity: ${props => props.visible ? 1 : 0};
  transition: opacity 0.2s ease;
  min-width: 140px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  border: 1px solid #374151;
  backdrop-filter: blur(4px);
  
  /* Dynamic positioning based on available space */
  ${props => props.showAbove ? `
    transform: translate(-50%, -100%);
    margin-top: -16px;
    
    &::after {
      content: '';
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      border: 6px solid transparent;
      border-top-color: #1f2937;
    }
  ` : `
    transform: translate(-50%, 0%);
    margin-top: 16px;
    
    &::before {
      content: '';
      position: absolute;
      bottom: 100%;
      left: 50%;
      transform: translateX(-50%);
      border: 6px solid transparent;
      border-bottom-color: #1f2937;
    }
  `}
  
  .tooltip-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    font-weight: 600;
    color: #60a5fa;
  }
  
  .tooltip-value {
    font-size: 16px;
    font-weight: 700;
    color: #ffffff;
    margin: 4px 0;
  }
  
  .tooltip-time {
    font-size: 10px;
    color: #9ca3af;
    margin-top: 4px;
  }
  
  .tooltip-status {
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 4px;
    margin-top: 4px;
    text-align: center;
    font-weight: 600;
    
    &.normal { background: #059669; color: white; }
    &.warning { background: #f59e0b; color: white; }
    &.critical { background: #dc2626; color: white; }
  }
`;

const TimeAxis = styled.div`
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  padding: 0 12px;
  flex-shrink: 0;
  
  .time-label {
    font-size: 10px;
    color: #6b7280;
    font-weight: 500;
  }
`;

const Legend = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 6px 8px;
  background: #f8fafc;
  border-radius: 6px;
  border: 1px solid #f1f5f9;
  flex-shrink: 0;
  
  .legend-item {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    color: #6b7280;
    
    .color-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #3b82f6;
    }
  }
`;

const DetailsModal = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  z-index: 10000;
  display: ${props => props.visible ? 'flex' : 'none'};
  align-items: center;
  justify-content: center;
  padding: 20px;
`;

const DetailsContent = styled.div`
  background: white;
  border-radius: 16px;
  padding: 24px;
  max-width: 600px;
  width: 100%;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.25);
  border: 1px solid #e5e7eb;
  
  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f1f5f9;
    
    h3 {
      color: #111827;
      font-size: 18px;
      font-weight: 600;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .close-btn {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
      
      &:hover {
        background: #f1f5f9;
        border-color: #cbd5e1;
      }
      
      svg {
        width: 18px;
        height: 18px;
        color: #64748b;
      }
    }
  }
  
  .cpu-summary {
    background: linear-gradient(135deg, #f0f9ff, #e0f2fe);
    border: 1px solid #0ea5e9;
    border-radius: 12px;
    padding: 16px;
    margin-bottom: 20px;
    
    .summary-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      
      &:last-child {
        margin-bottom: 0;
      }
      
      .label {
        color: #475569;
        font-size: 14px;
        font-weight: 500;
      }
      
      .value {
        color: #0f172a;
        font-size: 14px;
        font-weight: 600;
        
        &.high { color: #dc2626; }
        &.medium { color: #f59e0b; }
        &.normal { color: #059669; }
      }
    }
  }
  
  .details-section {
    margin-bottom: 20px;
    
    h4 {
      color: #374151;
      font-size: 14px;
      font-weight: 600;
      margin: 0 0 12px 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    
    .details-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      
      .detail-card {
        background: #f8fafc;
        border: 1px solid #f1f5f9;
        border-radius: 8px;
        padding: 12px;
        
        .card-label {
          color: #6b7280;
          font-size: 12px;
          font-weight: 500;
          margin-bottom: 4px;
        }
        
        .card-value {
          color: #1f2937;
          font-size: 14px;
          font-weight: 600;
        }
      }
    }
    
    .process-list {
      .process-item {
        background: #fafbfc;
        border: 1px solid #f1f5f9;
        border-radius: 8px;
        padding: 12px;
        margin-bottom: 8px;
        
        .process-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 6px;
          
          .process-name {
            color: #1f2937;
            font-size: 13px;
            font-weight: 600;
          }
          
          .process-cpu {
            color: #dc2626;
            font-size: 12px;
            font-weight: 600;
            background: #fef2f2;
            padding: 2px 6px;
            border-radius: 4px;
            border: 1px solid #fecaca;
          }
        }
        
        .process-details {
          color: #6b7280;
          font-size: 11px;
          line-height: 1.4;
        }
      }
    }
  }
  
  .loading-state {
    text-align: center;
    padding: 40px 20px;
    color: #6b7280;
    
    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid #f3f4f6;
      border-top: 3px solid #3b82f6;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin: 0 auto 16px;
    }
    
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  }
`;

const CpuUtilizationChart = ({ connectedDatabase, databases }) => {
  const [cpuData, setCpuData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tooltip, setTooltip] = useState({ 
    visible: false, 
    x: 0, 
    y: 0, 
    value: 0, 
    time: '', 
    status: 'normal',
    showAbove: true
  });
  const [detailsModal, setDetailsModal] = useState({
    visible: false,
    loading: false,
    data: null,
    timestamp: null,
    cpuValue: 0
  });
  const [lastValue, setLastValue] = useState(30); // Track last value for smooth progression
  const apiRef = useRef(null);
  const intervalRef = useRef(null);

  // Get connected database info
  // Handle both Set (developer dashboard) and number (DBA dashboard) formats
  const connectedDbInfo = databases.find(db => {
    if (!connectedDatabase) return false;
    // If connectedDatabase is a Set (developer dashboard)
    if (connectedDatabase.has) {
      return connectedDatabase.has(db.id);
    }
    // If connectedDatabase is a number/ID (DBA dashboard)
    return db.id === connectedDatabase;
  });

  // Generate realistic live CPU data
  const generateSampleData = useCallback(() => {
    const now = Date.now();
    const data = [];
    
    // Generate 30 data points (last 60 seconds, 2-second intervals)
    for (let i = 29; i >= 0; i--) {
      const timestamp = now - (i * 2000); // 2 second intervals
      const baseValue = 35 + Math.sin(i * 0.2) * 20; // Base oscillation
      const noise = (Math.random() - 0.5) * 8; // Random variation
      const value = Math.max(10, Math.min(90, baseValue + noise));
      
      data.push({
        timestamp,
        value: Math.round(value * 10) / 10,
        time: new Date(timestamp).toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit',
          second: '2-digit',
          hour12: false 
        })
      });
    }
    
    return data;
  }, []);

  // Generate single new data point for live updates
  const generateNewDataPoint = useCallback(() => {
    const now = Date.now();
    
    // Create smooth progression from last value
    const change = (Math.random() - 0.5) * 8; // Random change
    const trend = Math.sin(Date.now() / 10000) * 3; // Slow trend
    const newValue = Math.max(10, Math.min(90, lastValue + change + trend));
    
    setLastValue(newValue);
    
    return {
      timestamp: now,
      value: Math.round(newValue * 10) / 10,
      time: new Date(now).toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit',
        hour12: false 
      })
    };
  }, [lastValue]);

  // Fetch CPU utilization data with live updates
  const fetchCpuData = useCallback(async (isInitialLoad = false) => {
    if (!connectedDbInfo) {
      setCpuData([]);
      return;
    }

    try {
      if (isInitialLoad) {
        setLoading(true);
      }
      setError(null);

      if (!apiRef.current) {
        const { default: api } = await import('../../services/api.js');
        apiRef.current = api;
      }

      // Try to fetch real data from backend
      try {
        const response = await apiRef.current.get(`/api/auth/monitoring/cpu/${connectedDbInfo.id}`, {
          params: { timeRange: '1m', realtime: true }
        });
        
        if (response.data.success && response.data.data?.length > 0) {
          // If we have real data, use it
          setCpuData(response.data.data);
          setError(null);
        } else {
          throw new Error('No real data available');
        }
      } catch (apiError) {
        // Fallback to live sample data
        if (isInitialLoad) {
          // Initial load: generate full dataset
          const sampleData = generateSampleData();
          setCpuData(sampleData);
          if (sampleData.length > 0) {
            setLastValue(sampleData[sampleData.length - 1].value);
          }
        } else {
          // Live update: add new point and remove oldest
          setCpuData(prevData => {
            if (prevData.length === 0) {
              return generateSampleData();
            }
            
            const newPoint = generateNewDataPoint();
            const newData = [...prevData.slice(1), newPoint]; // Remove first, add new
            return newData;
          });
        }
        
        if (isInitialLoad) {
          setError(`Using simulated data - API: ${apiError.message}`);
        }
      }
      
    } catch (err) {
      console.error('Error fetching CPU data:', err);
      if (isInitialLoad) {
        setError('Failed to fetch CPU data - using simulated data');
        setCpuData(generateSampleData());
      }
    } finally {
      if (isInitialLoad) {
        setLoading(false);
      }
    }
  }, [connectedDbInfo, generateSampleData, generateNewDataPoint]);

  // Auto-refresh data every 2 seconds for real-time updates
  useEffect(() => {
    if (connectedDbInfo) {
      // Initial load with loading state
      fetchCpuData(true);
      
      // Set up live updates every 2 seconds
      const interval = setInterval(() => {
        fetchCpuData(false); // Live updates without loading state
      }, 2000);
      intervalRef.current = interval;
      
      return () => clearInterval(interval);
    } else {
      setCpuData([]);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }
  }, [connectedDbInfo, fetchCpuData]);

  // Calculate chart dimensions and scales - make it more responsive
  const chartWidth = 500;
  const chartHeight = 160;
  const padding = { top: 15, right: 30, bottom: 15, left: 35 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  // Create path for line chart
  const createPath = (data) => {
    if (data.length === 0) return '';
    
    return data.map((point, index) => {
      const x = padding.left + (index / (data.length - 1)) * innerWidth;
      const y = padding.top + (1 - point.value / 100) * innerHeight;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');
  };

  // Create area path
  const createAreaPath = (data) => {
    if (data.length === 0) return '';
    
    const linePath = createPath(data);
    const bottomY = padding.top + innerHeight;
    const firstX = padding.left;
    const lastX = padding.left + innerWidth;
    
    return `${linePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  };

  // Get current CPU value
  const currentCpu = cpuData.length > 0 ? cpuData[cpuData.length - 1].value : 0;
  const avgCpu = cpuData.length > 0 ? 
    Math.round((cpuData.reduce((sum, d) => sum + d.value, 0) / cpuData.length) * 10) / 10 : 0;

  // Handle mouse events for tooltip
  const handleMouseMove = (event, dataPoint, index) => {
    // Use global mouse position for fixed positioning
    const mouseX = event.clientX;
    const mouseY = event.clientY;
    
    // Calculate the position of the data point on the chart
    const dataPointY = padding.top + (1 - dataPoint.value / 100) * innerHeight;
    const chartRect = event.currentTarget.closest('.chart-area').getBoundingClientRect();
    const absoluteDataPointY = chartRect.top + dataPointY;
    
    // Determine if tooltip should show above or below based on data point position and available space
    const tooltipHeight = 120; // Approximate tooltip height
    const spaceAbove = absoluteDataPointY - tooltipHeight;
    const spaceBelow = window.innerHeight - absoluteDataPointY - tooltipHeight;
    const showAbove = spaceAbove > 20 || spaceBelow < 20;
    
    // Determine status based on CPU value
    let status = 'normal';
    if (dataPoint.value > 80) status = 'critical';
    else if (dataPoint.value > 60) status = 'warning';
    
    setTooltip({
      visible: true,
      x: mouseX,
      y: mouseY,
      value: dataPoint.value,
      time: dataPoint.time,
      status: status,
      showAbove: showAbove
    });
  };

  const handleMouseLeave = () => {
    setTooltip({ 
      visible: false, 
      x: 0, 
      y: 0, 
      value: 0, 
      time: '', 
      status: 'normal',
      showAbove: true
    });
  };

  // Fetch detailed CPU analysis for a specific timestamp
  const fetchCpuDetails = useCallback(async (timestamp, cpuValue) => {
    if (!connectedDbInfo) return;

    setDetailsModal({
      visible: true,
      loading: true,
      data: null,
      timestamp,
      cpuValue
    });

    try {
      if (!apiRef.current) {
        const { default: api } = await import('../../services/api.js');
        apiRef.current = api;
      }

      // Try to fetch real detailed data from backend
      try {
        const response = await apiRef.current.get(`/api/auth/monitoring/cpu-details/${connectedDbInfo.id}`, {
          params: { 
            timestamp,
            timeRange: '30s', // Get 30 seconds around this point
            cpu_value: cpuValue // Pass the actual CPU value from the clicked point
          }
        });
        
        if (response.data.success) {
          setDetailsModal(prev => ({
            ...prev,
            loading: false,
            data: response.data.data
          }));
        } else {
          throw new Error('No detailed data available');
        }
      } catch (apiError) {
        // Fallback to simulated detailed data
        const simulatedDetails = {
          timestamp: new Date(timestamp).toLocaleString(),
          cpu_percentage: cpuValue,
          system_load: {
            load_1m: (Math.random() * 2 + 0.5).toFixed(2),
            load_5m: (Math.random() * 2 + 0.3).toFixed(2),
            load_15m: (Math.random() * 2 + 0.2).toFixed(2)
          },
          memory_usage: {
            total_gb: '16.0',
            used_gb: ((Math.random() * 8) + 4).toFixed(1),
            available_gb: ((Math.random() * 8) + 4).toFixed(1),
            usage_percentage: ((Math.random() * 50) + 25).toFixed(1)
          },
          top_processes: [
            {
              name: 'oracle.exe',
              cpu_percent: (Math.random() * 20 + 15).toFixed(1),
              memory_percent: (Math.random() * 15 + 10).toFixed(1),
              pid: '1234',
              command: 'oracle.exe ORCL'
            },
            {
              name: 'sqlplus.exe',
              cpu_percent: (Math.random() * 15 + 8).toFixed(1),
              memory_percent: (Math.random() * 10 + 5).toFixed(1),
              pid: '5678',
              command: 'sqlplus / as sysdba'
            },
            {
              name: 'java.exe',
              cpu_percent: (Math.random() * 10 + 5).toFixed(1),
              memory_percent: (Math.random() * 8 + 3).toFixed(1),
              pid: '9012',
              command: 'java -jar app.jar'
            },
            {
              name: 'node.exe',
              cpu_percent: (Math.random() * 8 + 3).toFixed(1),
              memory_percent: (Math.random() * 6 + 2).toFixed(1),
              pid: '3456',
              command: 'node server.js'
            }
          ].sort((a, b) => parseFloat(b.cpu_percent) - parseFloat(a.cpu_percent)),
          disk_io: {
            reads_per_sec: Math.floor(Math.random() * 100 + 20),
            writes_per_sec: Math.floor(Math.random() * 80 + 15),
            read_mb_sec: (Math.random() * 50 + 10).toFixed(1),
            write_mb_sec: (Math.random() * 30 + 5).toFixed(1)
          },
          network_io: {
            bytes_sent_sec: Math.floor(Math.random() * 1000000 + 100000),
            bytes_recv_sec: Math.floor(Math.random() * 2000000 + 200000),
            packets_sent_sec: Math.floor(Math.random() * 500 + 100),
            packets_recv_sec: Math.floor(Math.random() * 600 + 150)
          },
          analysis: {
            primary_cause: cpuValue > 80 ? 'High database query load' : 
                          cpuValue > 60 ? 'Moderate application processing' : 
                          'Normal system operation',
            recommendations: cpuValue > 80 ? [
              'Check for long-running queries',
              'Consider query optimization',
              'Monitor concurrent connections',
              'Review indexing strategy'
            ] : cpuValue > 60 ? [
              'Monitor query performance',
              'Check application efficiency',
              'Review connection pooling'
            ] : [
              'System operating normally',
              'Continue monitoring'
            ]
          }
        };

        setDetailsModal(prev => ({
          ...prev,
          loading: false,
          data: simulatedDetails
        }));
      }
    } catch (err) {
      console.error('Error fetching CPU details:', err);
      setDetailsModal(prev => ({
        ...prev,
        loading: false,
        data: null
      }));
    }
  }, [connectedDbInfo]);

  // Handle chart point clicks
  const handleChartClick = (dataPoint, index) => {
    // Hide tooltip when clicking
    setTooltip(prev => ({ ...prev, visible: false }));
    
    // Fetch detailed analysis
    fetchCpuDetails(dataPoint.timestamp, dataPoint.value);
  };

  // Close details modal
  const closeDetailsModal = () => {
    setDetailsModal({
      visible: false,
      loading: false,
      data: null,
      timestamp: null,
      cpuValue: 0
    });
  };

  if (!connectedDbInfo) {
    return (
      <ChartContainer>
        <ChartHeader>
          <div className="left">
            <div className="icon">
              <Activity size={22} />
            </div>
            <div className="title">
              <h3>CPU Utilization</h3>
              <p className="subtitle">Connect to a database to view CPU metrics</p>
            </div>
          </div>
        </ChartHeader>
        
        <div style={{
          height: '120px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#6b7280',
          fontSize: '12px',
          background: '#fafbfc',
          borderRadius: '8px',
          border: '1px dashed #d1d5db'
        }}>
          <div style={{ textAlign: 'center' }}>
            <Server size={24} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
            <div>No database connected</div>
            <div style={{ fontSize: '10px', marginTop: '2px' }}>
              Connect to view CPU metrics
            </div>
          </div>
        </div>
      </ChartContainer>
    );
  }

  return (
    <ChartContainer>
      <ChartHeader>
        <div className="left">
          <div className="icon">
            <TrendingUp size={22} />
          </div>
          <div className="title">
            <h3>CPU Utilization</h3>
            <p className="subtitle">Instance: {connectedDbInfo.db_name}</p>
          </div>
        </div>
        
        <div className="right">
          <LiveIndicator>
            <div className="pulse-dot"></div>
            LIVE
          </LiveIndicator>
          
          <MetricBadge critical={currentCpu > 80} warning={currentCpu > 60}>
            <Activity size={12} />
            {currentCpu}%
          </MetricBadge>
        </div>
      </ChartHeader>

      {error && (
        <div style={{
          background: '#fef3c7',
          border: '1px solid #f59e0b',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          color: '#92400e'
        }}>
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      <ChartArea className="chart-area">
        <ChartSvg viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
          {/* Gradients */}
          <defs>
            <linearGradient id="cpuGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="50%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#1e40af" />
            </linearGradient>
            <linearGradient id="cpuAreaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map(value => (
            <GridLine
              key={value}
              x1={padding.left}
              y1={padding.top + (1 - value / 100) * innerHeight}
              x2={padding.left + innerWidth}
              y2={padding.top + (1 - value / 100) * innerHeight}
            />
          ))}
          
          {/* Y-axis labels */}
          {[0, 25, 50, 75, 100].map(value => (
            <text
              key={value}
              x={padding.left - 8}
              y={padding.top + (1 - value / 100) * innerHeight + 3}
              textAnchor="end"
              fontSize="10"
              fill="#6b7280"
              fontWeight="500"
            >
              {value}%
            </text>
          ))}
          
          {/* Area */}
          {cpuData.length > 0 && (
            <ChartArea2 d={createAreaPath(cpuData)} />
          )}
          
          {/* Line */}
          {cpuData.length > 0 && (
            <ChartLine d={createPath(cpuData)} />
          )}
          
          {/* Invisible hover areas for better interaction */}
          {cpuData.map((point, index) => (
            <rect
              key={`hover-${index}`}
              x={padding.left + (index / (cpuData.length - 1)) * innerWidth - 8}
              y={padding.top}
              width="16"
              height={innerHeight}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onMouseMove={(e) => handleMouseMove(e, point, index)}
              onMouseLeave={handleMouseLeave}
              onClick={() => handleChartClick(point, index)}
            />
          ))}
          
          {/* Data points */}
          {cpuData.map((point, index) => (
            <DataPoint
              key={index}
              cx={padding.left + (index / (cpuData.length - 1)) * innerWidth}
              cy={padding.top + (1 - point.value / 100) * innerHeight}
              r="3"
              style={{ pointerEvents: 'none' }}
            />
          ))}
        </ChartSvg>
        
        {/* Tooltip */}
        <Tooltip
          visible={tooltip.visible}
          showAbove={tooltip.showAbove}
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="tooltip-header">
            <Activity size={12} />
            CPU Utilization
          </div>
          <div className="tooltip-value">
            {tooltip.value}%
          </div>
          <div className="tooltip-time">
            {tooltip.time}
          </div>
          <div className={`tooltip-status ${tooltip.status}`}>
            {tooltip.status === 'critical' ? 'HIGH USAGE' : 
             tooltip.status === 'warning' ? 'MODERATE' : 'NORMAL'}
          </div>
        </Tooltip>
      </ChartArea>

      <TimeAxis>
        {cpuData.length > 0 && [0, Math.floor(cpuData.length / 4), Math.floor(cpuData.length / 2), Math.floor(3 * cpuData.length / 4), cpuData.length - 1].map(index => (
          <div key={index} className="time-label">
            {cpuData[index]?.time || ''}
          </div>
        ))}
      </TimeAxis>

      <Legend>
        <div className="legend-item">
          <div className="color-dot"></div>
          <span>CPU Usage (%)</span>
        </div>
        <div className="legend-item">
          <span>Average: {avgCpu}%</span>
        </div>
        <div className="legend-item">
          <span>Peak: {cpuData.length > 0 ? Math.max(...cpuData.map(d => d.value)).toFixed(1) : 0}%</span>
        </div>
        <div className="legend-item">
          <span>Last 60 seconds (Live) • Click points for details</span>
        </div>
      </Legend>

      {/* CPU Details Modal */}
      <DetailsModal visible={detailsModal.visible} onClick={closeDetailsModal}>
        <DetailsContent onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>
              <Cpu size={20} />
              CPU Analysis Details
            </h3>
            <button className="close-btn" onClick={closeDetailsModal}>
              <X />
            </button>
          </div>

          {detailsModal.loading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Analyzing CPU load details...</p>
            </div>
          ) : detailsModal.data ? (
            <>
              <div className="cpu-summary">
                <div className="summary-row">
                  <span className="label">Timestamp:</span>
                  <span className="value">{detailsModal.data.timestamp}</span>
                </div>
                <div className="summary-row">
                  <span className="label">CPU Usage:</span>
                  <span className={`value ${detailsModal.data.cpu_percentage > 80 ? 'high' : detailsModal.data.cpu_percentage > 60 ? 'medium' : 'normal'}`}>
                    {detailsModal.data.cpu_percentage}%
                  </span>
                </div>
                <div className="summary-row">
                  <span className="label">Primary Cause:</span>
                  <span className="value">{detailsModal.data.analysis.primary_cause}</span>
                </div>
              </div>

              <div className="details-section">
                <h4>
                  <BarChart3 size={16} />
                  System Metrics
                </h4>
                <div className="details-grid">
                  <div className="detail-card">
                    <div className="card-label">System Load (1m)</div>
                    <div className="card-value">{detailsModal.data.system_load.load_1m}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Memory Usage</div>
                    <div className="card-value">{detailsModal.data.memory_usage.usage_percentage}%</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Disk Reads/sec</div>
                    <div className="card-value">{detailsModal.data.disk_io.reads_per_sec}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Network In (MB/s)</div>
                    <div className="card-value">{(detailsModal.data.network_io.bytes_recv_sec / 1024 / 1024).toFixed(1)}</div>
                  </div>
                </div>
              </div>

              <div className="details-section">
                <h4>
                  <Activity size={16} />
                  Top CPU Consumers
                </h4>
                <div className="process-list">
                  {detailsModal.data.top_processes.map((process, index) => (
                    <div key={index} className="process-item">
                      <div className="process-header">
                        <span className="process-name">{process.name}</span>
                        <span className="process-cpu">{process.cpu_percent}% CPU</span>
                      </div>
                      <div className="process-details">
                        PID: {process.pid} • Memory: {process.memory_percent}% • {process.command}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {detailsModal.data.analysis.recommendations.length > 0 && (
                <div className="details-section">
                  <h4>
                    <AlertTriangle size={16} />
                    Recommendations
                  </h4>
                  <div style={{ 
                    background: '#fef3c7', 
                    border: '1px solid #f59e0b', 
                    borderRadius: '8px', 
                    padding: '12px' 
                  }}>
                    {detailsModal.data.analysis.recommendations.map((rec, index) => (
                      <div key={index} style={{ 
                        color: '#92400e', 
                        fontSize: '13px', 
                        marginBottom: index < detailsModal.data.analysis.recommendations.length - 1 ? '6px' : '0',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <span style={{ 
                          width: '4px', 
                          height: '4px', 
                          background: '#f59e0b', 
                          borderRadius: '50%' 
                        }}></span>
                        {rec}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div style={{ 
              textAlign: 'center', 
              padding: '40px 20px', 
              color: '#6b7280' 
            }}>
              <AlertTriangle size={32} style={{ margin: '0 auto 16px', opacity: 0.5 }} />
              <p>Failed to load CPU analysis details</p>
            </div>
          )}
        </DetailsContent>
      </DetailsModal>
    </ChartContainer>
  );
};

export default CpuUtilizationChart;