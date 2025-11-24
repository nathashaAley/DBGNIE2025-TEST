import React, { useState, useEffect, useCallback, useRef } from 'react';
import styled from 'styled-components';
import { Database, BarChart3, FileText, Search, Bookmark, Clock, CheckCircle, RotateCw, AlertTriangle, ChevronDown, ChevronUp, Wifi, WifiOff, X, Server, Bell, Activity, Settings, MessageCircle, Home, Archive, LogOut, Package, Eye, Upload, Download, BarChart2 } from 'lucide-react';
import CpuUtilizationChart from './developer/CpuUtilizationChart';
import EBSResponsibilities from './developer/EBSResponsibilities';
import BlockingSessionsCard from './developer/BlockingSessionsCard';
import SQLExecutionTrendingCard from './developer/SQLExecutionTrendingCard';
import PackageCard from './PackageCard';
import ViewsCard from './ViewsCard';
import ModuleFileExport from './ModuleFileExport';
import BounceRequestsModal from './BounceRequestsModal';
import gbLogo from '../assets/GBlogo.png';
import ConcurrentSessionIndicator from './ConcurrentSessionIndicator';

const DashboardContainer = styled.div`
  min-height: 100vh;
  background: #f8fafc;
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

const Header = styled.header`
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  padding: 8px 40px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition: all 0.2s ease;
`;

const Logo = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  .logo-image {
    height: 60px;
    width: auto;
    object-fit: contain;
  }

  .icon {
    width: 36px;
    height: 36px;
    background: linear-gradient(135deg, #6366f1, #4f46e5);
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    box-shadow: 0 2px 8px rgba(99, 102, 241, 0.2);
  }

  .brand {
    .name {
      color: #111827;
      font-size: 16px;
      font-weight: 700;
      margin: 0;
      line-height: 1.2;
      letter-spacing: -0.02em;
    }

    .tagline {
      color: #6b7280;
      font-size: 11px;
      margin: 2px 0 0 0;
      font-weight: 500;
    }
  }
`;

const NavigationSection = styled.div`
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  padding: 0 40px;
`;

const Navigation = styled.nav`
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 1400px;
  margin: 0 auto;

  .nav-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 16px 20px;
    color: #6b7280;
    text-decoration: none;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    border-bottom: 2px solid transparent;
    position: relative;

    &:hover {
      color: #111827;
      background: #f9fafb;
    }

    &.active {
      color: #6366f1;
      border-bottom-color: #6366f1;
      background: linear-gradient(180deg, transparent, #eef2ff);
    }

    .icon {
      width: 18px;
      height: 18px;
      transition: color 0.2s ease;
    }
  }
`;

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 20px;
`;

const UserMenuContainer = styled.div`
  position: relative;
`;

const UserMenuButton = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  background: white;
  border: 1.5px solid #e5e7eb;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    border-color: #6366f1;
    background: #f9fafb;
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.06);
  }

  .avatar {
    width: 36px;
    height: 36px;
    background: linear-gradient(135deg, #6366f1, #4f46e5);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-weight: 600;
    font-size: 14px;
    box-shadow: 0 2px 6px rgba(99, 102, 241, 0.2);
  }

  .user-info {
    text-align: left;

    .name {
      color: #111827;
      font-size: 14px;
      font-weight: 600;
      margin: 0;
    }

    .role {
      color: #6b7280;
      font-size: 12px;
      margin: 0;
    }
  }

  .chevron {
    color: #9ca3af;
    transition: transform 0.2s ease;
    transform: ${props => props.isOpen ? 'rotate(180deg)' : 'rotate(0deg)'};
  }
`;

const UserDropdown = styled.div`
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 10px;
  background: white;
  border: 1.5px solid #e5e7eb;
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  z-index: 1000;
  min-width: 220px;

  .dropdown-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 18px;
    color: #111827;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
    border: none;
    background: none;
    width: 100%;
    text-align: left;

    &:hover {
      background: #f3f4f6;
    }

    &.logout {
      color: #ef4444;

      &:hover {
        background: #fef2f2;
      }
    }

    .icon {
      width: 18px;
      height: 18px;
    }
  }
`;

const MainContent = styled.div`
  padding: 32px;
  max-width: 1400px;
  margin: 0 auto;
`;

const DashboardContent = styled.div`
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
`;

const WelcomeCard = styled.div`
  background: white;
  border-radius: 12px;
  padding: 32px;
  margin-bottom: 32px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e5e7eb;
  
  h2 {
    color: #1f2937;
    font-size: 24px;
    font-weight: 600;
    margin: 0 0 8px 0;
    letter-spacing: -0.025em;
  }
  
  p {
    color: #6b7280;
    font-size: 16px;
    margin: 0;
  }
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 24px;
  margin-bottom: 32px;
`;

const StatCard = styled.div`
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: ${props => props.clickable ? 'pointer' : 'default'};
  transition: all 0.2s ease;
  min-height: 100px;
  
  ${props => props.clickable && `
    &:hover {
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
      transform: translateY(-1px);
    }
  `}
  
  .icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: ${props => props.color || '#059669'};
    color: white;
    flex-shrink: 0;
  }
  
  .content {
    flex: 1;
    min-width: 0;
    
    .title {
      color: #6b7280;
      font-size: 14px;
      font-weight: 500;
      margin: 0 0 4px 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    
    .value {
      color: #1f2937;
      font-size: 20px;
      font-weight: 600;
      margin: 0;
      line-height: 1.2;
    }
    
    .subtitle {
      color: #9ca3af;
      font-size: 12px;
      margin: 4px 0 0 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 180px;
    }
  }
  
  .expand-icon {
    color: #6b7280;
    transition: transform 0.2s ease;
    flex-shrink: 0;
    ${props => props.expanded && 'transform: rotate(180deg);'}
  }
`;


const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
  backdrop-filter: blur(4px);
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 16px;
  width: 100%;
  max-width: 800px;
  max-height: 80vh;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  position: relative;
  animation: modalSlideIn 0.3s ease-out;
  
  @keyframes modalSlideIn {
    from {
      opacity: 0;
      transform: scale(0.95) translateY(-20px);
    }
    to {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }
`;

const ModalHeader = styled.div`
  padding: 24px 32px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: linear-gradient(135deg, #f8fafc, #ffffff);
  
  h2 {
    color: #1f2937;
    font-size: 24px;
    font-weight: 700;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    
    .icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #3b82f6, #2563eb);
      color: white;
    }
  }
`;

const CloseButton = styled.button`
  width: 40px;
  height: 40px;
  border-radius: 8px;
  border: none;
  background: #f3f4f6;
  color: #6b7280;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  
  &:hover {
    background: #e5e7eb;
    color: #374151;
  }
`;

const ModalBody = styled.div`
  padding: 32px;
  max-height: 60vh;
  overflow-y: auto;
  
  &::-webkit-scrollbar {
    width: 6px;
  }
  
  &::-webkit-scrollbar-track {
    background: #f1f5f9;
    border-radius: 3px;
  }
  
  &::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 3px;
  }
  
  &::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }
`;

const ConnectionStatus = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
  background: ${props => props.connected ? 
    'linear-gradient(135deg, #dcfce7, #bbf7d0)' : 
    'linear-gradient(135deg, #f1f5f9, #e2e8f0)'};
  border-radius: 12px;
  margin-bottom: 24px;
  border: 1px solid ${props => props.connected ? '#86efac' : '#cbd5e1'};
  
  .status-icon {
    width: 24px;
    height: 24px;
    color: ${props => props.connected ? '#059669' : '#64748b'};
  }
  
  .status-text {
    flex: 1;
    
    .title {
      color: ${props => props.connected ? '#166534' : '#374151'};
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 4px 0;
    }
    
    .subtitle {
      color: ${props => props.connected ? '#059669' : '#64748b'};
      font-size: 14px;
      margin: 0;
    }
  }
`;

const DatabaseGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
`;

const DatabaseCard = styled.div`
  background: white;
  border-radius: 12px;
  padding: 20px;
  border: 1px solid #e5e7eb;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  
  &:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    transform: translateY(-2px);
    border-color: #cbd5e1;
  }
  
  .db-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 16px;
    
    .db-info {
      flex: 1;
      
      h4 {
        color: #1e293b;
        font-size: 18px;
        font-weight: 600;
        margin: 0 0 6px 0;
        display: flex;
        align-items: center;
        gap: 8px;
        
        .db-icon {
          width: 20px;
          height: 20px;
          color: #3b82f6;
        }
      }
      
      .client {
        color: #64748b;
        font-size: 13px;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        background: #f1f5f9;
        padding: 2px 8px;
        border-radius: 4px;
        display: inline-block;
      }
    }
    
    .status {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 20px;
      white-space: nowrap;
      
      &.connected {
        background: linear-gradient(135deg, #dcfce7, #bbf7d0);
        color: #166534;
        border: 1px solid #86efac;
      }
      
      &.disconnected {
        background: linear-gradient(135deg, #f1f5f9, #e2e8f0);
        color: #64748b;
        border: 1px solid #cbd5e1;
      }
      
      .status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: currentColor;
        animation: ${props => props.connected ? 'pulse 2s infinite' : 'none'};
      }
      
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
      }
    }
  }
  
  .db-details {
    margin-bottom: 20px;
    background: #f8fafc;
    border-radius: 8px;
    padding: 12px;
    
    .detail {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 0;
      font-size: 14px;
      
      &:not(:last-child) {
        border-bottom: 1px solid #e2e8f0;
      }
      
      .label {
        color: #64748b;
        font-weight: 500;
        min-width: 80px;
      }
      
      .value {
        color: #1e293b;
        font-family: 'SF Mono', 'Monaco', monospace;
        font-size: 13px;
        background: white;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 500;
      }
    }
  }
  
  .db-actions {
    display: flex;
    gap: 12px;
    justify-content: flex-end;
  }
`;

const LoadingMessage = styled.div`
  text-align: center;
  padding: 40px;
  color: #6b7280;
  font-size: 14px;
`;

const ErrorMessage = styled.div`
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  padding: 16px;
  color: #991b1b;
  font-size: 14px;
  text-align: center;
`;

const SuccessMessage = styled.div`
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 8px;
  padding: 16px;
  color: #166534;
  font-size: 14px;
  text-align: center;
  margin-bottom: 16px;
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 40px 20px;
  color: #6b7280;
  
  .icon {
    width: 48px;
    height: 48px;
    margin: 0 auto 16px;
    color: #d1d5db;
  }
  
  .title {
    font-size: 18px;
    font-weight: 600;
    margin: 0 0 8px;
    color: #374151;
  }
  
  .subtitle {
    font-size: 14px;
    line-height: 1.5;
    margin: 0;
    max-width: 300px;
    margin: 0 auto;
  }
`;

const ConnectButton = styled.button`
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 120px;
  justify-content: center;
  
  &.connect {
    background: linear-gradient(135deg, #3b82f6, #2563eb);
    color: white;
    box-shadow: 0 2px 4px rgba(59, 130, 246, 0.3);
    
    &:hover:not(:disabled) {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      transform: translateY(-1px);
      box-shadow: 0 4px 8px rgba(59, 130, 246, 0.4);
    }
    
    &:disabled {
      background: #94a3b8;
      cursor: not-allowed;
      transform: none;
      box-shadow: none;
    }
  }
  
  &.disconnect {
    background: linear-gradient(135deg, #ef4444, #dc2626);
    color: white;
    box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3);
    
    &:hover:not(:disabled) {
      background: linear-gradient(135deg, #dc2626, #b91c1c);
      transform: translateY(-1px);
      box-shadow: 0 4px 8px rgba(239, 68, 68, 0.4);
    }
  }
`;

const RefreshButton = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  
  &:hover:not(:disabled) {
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    transform: translateY(-1px);
  }
  
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }
`;

const UserDashboard = ({ user }) => {
  const [activeTab, setActiveTab] = useState('home');
  const [databases, setDatabases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [connectedDatabases, setConnectedDatabases] = useState(() => {
    // Restore connected databases from localStorage on initial load
    try {
      const saved = localStorage.getItem('connectedDatabases');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch (error) {
      console.error('Error loading connected databases from localStorage:', error);
      return new Set();
    }
  });
  const [connectingDatabases, setConnectingDatabases] = useState(new Set());
  // Add active database state to track which database is currently being used
  const [activeDatabaseId, setActiveDatabaseId] = useState(() => {
    try {
      return localStorage.getItem('activeDatabaseId') || null;
    } catch (error) {
      console.error('Error loading active database from localStorage:', error);
      return null;
    }
  });
  const [showDatabaseModal, setShowDatabaseModal] = useState(false);
  const [dbaUpdates, setDbaUpdates] = useState([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [showUpdatesModal, setShowUpdatesModal] = useState(false);
  const [showAlertLogsModal, setShowAlertLogsModal] = useState(false);
  const [alertLogsLines, setAlertLogsLines] = useState('100');
  const [alertLogsLoading, setAlertLogsLoading] = useState(false);
  const [alertLogsContent, setAlertLogsContent] = useState('');
  const [showAlertLogsResults, setShowAlertLogsResults] = useState(false);
  const [alertLogsAnalysis, setAlertLogsAnalysis] = useState('');
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [analyzingLogs, setAnalyzingLogs] = useState(false);

  // Package Modal State
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [showViewsModal, setShowViewsModal] = useState(false);
  const [showModuleExportModal, setShowModuleExportModal] = useState(false);
  const [showBounceRequestsModal, setShowBounceRequestsModal] = useState(false);
  
  // Log Files Modal States
  const [showLogFileModal, setShowLogFileModal] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [logFileLoading, setLogFileLoading] = useState(false);
  const [logFileProgress, setLogFileProgress] = useState('');

  // Output Files Modal States
  const [showOutputFileModal, setShowOutputFileModal] = useState(false);
  const [outputRequestId, setOutputRequestId] = useState('');
  const [outputFileLoading, setOutputFileLoading] = useState(false);
  const [outputFileProgress, setOutputFileProgress] = useState('');

  // LDT Files Modal States
  const [showLdtModal, setShowLdtModal] = useState(false);
  const [showLdtFormModal, setShowLdtFormModal] = useState(false);
  const [fndloadTypes, setFndloadTypes] = useState([]);
  const [selectedFndloadType, setSelectedFndloadType] = useState('');
  const [ldtInputs, setLdtInputs] = useState({});
  const [ldtLoading, setLdtLoading] = useState(false);
  const [ldtProgress, setLdtProgress] = useState('');
  const [ldtError, setLdtError] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = useCallback(async () => {
    try {
      if (!apiRef.current) {
        const { default: api } = await import('../services/api.js');
        apiRef.current = api;
      }
      
      await apiRef.current.post('/api/auth/logout/');
      localStorage.removeItem('user');
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('connectedDatabases');
      // Clear connected databases state immediately
      setConnectedDatabases(new Set());
      window.location.href = '/login';
    } catch (err) {
      console.error('Logout error:', err);
      localStorage.removeItem('user');
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('connectedDatabases');
      // Clear connected databases state immediately
      setConnectedDatabases(new Set());
      window.location.href = '/login';
    }
  }, []);
  
  const apiRef = useRef(null);
  const intervalRef = useRef(null);

  // Fetch DBA Updates from API
  const fetchDBAUpdates = useCallback(async () => {
    try {
      setLoadingUpdates(true);
      
      if (!apiRef.current) {
        const { default: api } = await import('../services/api.js');
        apiRef.current = api;
      }
      
      // Fetch updates from API
      const response = await apiRef.current.get('/api/auth/dba/updates/');
      
      if (response.data.success) {
        const updates = response.data.updates || [];
        setDbaUpdates(updates);
        console.log('✅ DBA updates loaded from API:', updates.length, 'updates');
        console.log('Updates:', updates);
      } else {
        console.warn('API returned unsuccessful response:', response.data);
        setDbaUpdates([]);
      }
      
    } catch (err) {
      console.error('❌ Error fetching DBA updates from API:', err);
      // Set empty array on error
      setDbaUpdates([]);
    } finally {
      setLoadingUpdates(false);
    }
  }, []);

  const fetchUserDatabases = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (!apiRef.current) {
        const { default: api } = await import('../services/api.js');
        apiRef.current = api;
      }
      
      const response = await apiRef.current.get('/api/auth/user/databases/');
      setDatabases(response.data.databases);
      console.log('User databases loaded:', response.data);
    } catch (err) {
      console.error('Error fetching databases:', err);
      setError('Failed to load databases. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadAPI = async () => {
      if (!apiRef.current) {
        try {
          const { default: api } = await import('../services/api.js');
          apiRef.current = api;
        } catch (error) {
          console.error('Failed to load API:', error);
        }
      }
    };
    loadAPI();
    fetchUserDatabases();
    fetchDBAUpdates();

    // Set up auto-refresh interval for DBA updates
    const startAutoRefresh = () => {
      // Refresh every 30 seconds to get latest updates
      intervalRef.current = setInterval(() => {
        console.log('🔄 Auto-refreshing DBA updates...');
        fetchDBAUpdates();
      }, 30000);
    };

    const stopAutoRefresh = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    // Start auto-refresh
    startAutoRefresh();
    
    return () => {
      stopAutoRefresh();
    };
  }, [fetchDBAUpdates, fetchUserDatabases]);

  // Auto-set active database when connections change
  useEffect(() => {
    if (connectedDatabases.size > 0 && !activeDatabaseId) {
      // If no active database is set but there are connected databases, set the first one as active
      const firstConnectedId = Array.from(connectedDatabases)[0];
      setActiveDatabaseId(firstConnectedId);
      localStorage.setItem('activeDatabaseId', firstConnectedId);
    } else if (connectedDatabases.size === 0 && activeDatabaseId) {
      // If no databases are connected, clear the active database
      setActiveDatabaseId(null);
      localStorage.removeItem('activeDatabaseId');
    } else if (activeDatabaseId && !connectedDatabases.has(activeDatabaseId)) {
      // If the active database is no longer connected, clear it
      setActiveDatabaseId(null);
      localStorage.removeItem('activeDatabaseId');
    }
  }, [connectedDatabases, activeDatabaseId]);

  const handleConnect = useCallback(async (database) => {
    try {
      setConnectingDatabases(prev => new Set([...prev, database.id]));
      setError(null);
      setSuccess(null);

      // Import apiLdt directly for long timeout (10 minutes for DB connections)
      const { apiLdt } = await import('../services/api.js');

      const response = await apiLdt.post('/api/auth/database/connect/', {
        database_id: database.id
      });
      
      if (response.data.success) {
        let wasConnected = false;
        setConnectedDatabases(prev => {
          wasConnected = prev.size > 0;
          // Single connection only - clear previous connections and set new one
          const newSet = new Set([database.id]);
          // Save to localStorage
          localStorage.setItem('connectedDatabases', JSON.stringify(Array.from(newSet)));
          return newSet;
        });
        // Set this database as the active database
        setActiveDatabaseId(database.id);
        localStorage.setItem('activeDatabaseId', database.id);
        // Show different message if user was already connected to another database
        setSuccess(wasConnected
          ? `Disconnected from previous database and connected to ${database.db_name}`
          : `Successfully connected to ${database.db_name}`);
      } else {
        setError('Connection failed: ' + response.data.error);
      }
    } catch (err) {
      console.error('Connection error:', err);
      const errorMessage = err.response?.data?.error || err.message || 'Connection failed';
      setError('Connection failed: ' + errorMessage);
    } finally {
      setConnectingDatabases(prev => {
        const newSet = new Set(prev);
        newSet.delete(database.id);
        return newSet;
      });
    }
  }, []);

  const handleDisconnect = useCallback((database) => {
    setConnectedDatabases(prev => {
      const newSet = new Set(prev);
      newSet.delete(database.id);
      // Save to localStorage
      localStorage.setItem('connectedDatabases', JSON.stringify(Array.from(newSet)));
      return newSet;
    });
    // Clear active database if this was the active one
    if (activeDatabaseId === database.id) {
      setActiveDatabaseId(null);
      localStorage.removeItem('activeDatabaseId');
    }
    setSuccess(`Disconnected from ${database.db_name}`);
  }, [activeDatabaseId]);

  // Helper function to get the currently active database
  const getActiveDatabase = useCallback(() => {
    // First try to use the explicitly set active database
    if (activeDatabaseId && connectedDatabases.has(activeDatabaseId)) {
      return databases.find(db => db.id === activeDatabaseId);
    }
    // Fallback: if there's only one connected database, use it
    if (connectedDatabases.size === 1) {
      const dbId = Array.from(connectedDatabases)[0];
      return databases.find(db => db.id === dbId);
    }
    // No active database
    return null;
  }, [activeDatabaseId, connectedDatabases, databases]);

  // Handle Fetch Alert Logs
  const handleFetchAlertLogs = useCallback(() => {
    // Check if any database is connected
    if (connectedDatabases.size === 0) {
      setError('Please connect to a database first to fetch alert logs.');
      return;
    }

    // Show the modal to get user input
    setShowAlertLogsModal(true);
  }, [connectedDatabases]);

  // Handle Log File Modal
  const handleLogFileClick = useCallback(() => {
    // Check if any database is connected
    if (connectedDatabases.size === 0) {
      setError('Please connect to a database first to fetch log files.');
      return;
    }

    // Show the modal to get request ID
    setShowLogFileModal(true);
  }, [connectedDatabases]);

  // Fetch log file from server
  const fetchLogFile = useCallback(async () => {
    try {
      if (!requestId || requestId.trim() === '') {
        setError('Please enter a valid Request ID.');
        return;
      }

      const activeDb = getActiveDatabase();

      if (!activeDb) {
        setError('No active database found. Please connect to a database first.');
        return;
      }

      // Load long-running API service for log file fetching
      const { apiLongRunning } = await import('../services/api.js');

      setLogFileLoading(true);
      setError(null);
      setLogFileProgress('Starting log file fetch...');

      // Simulate progress updates while making the API call
      const progressMessages = [
        'Starting log file fetch...',
        'Connecting to instance...',
        'Connection successful!',
        'Searching for log file...',
        'File found! Reading content...',
        'File retrieved successfully!'
      ];

      let progressIndex = 0;
      const progressInterval = setInterval(() => {
        if (progressIndex < progressMessages.length - 1) {
          progressIndex++;
          setLogFileProgress(progressMessages[progressIndex]);
        }
      }, 3000); // Update every 3 seconds

      try {
        // Debug authentication token
        const token = localStorage.getItem('accessToken');
        console.log('Debug - Token exists:', !!token);
        console.log('Debug - Database ID:', activeDb.id);
        console.log('Debug - Request ID:', requestId.trim());

        // Call backend API to fetch log file with longer timeout
        const response = await apiLongRunning.post('/api/auth/fetch-log-file/', {
          database_id: activeDb.id,
          request_id: requestId.trim()
        });

        clearInterval(progressInterval);
        setLogFileProgress('File retrieved successfully!');

      if (response.data.success) {
        // Create a blob and download the file
        const blob = new Blob([response.data.content], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = response.data.filename || `logfile_${requestId}.log`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        setSuccess(`Log file for Request ID ${requestId} downloaded successfully!`);
        setShowLogFileModal(false);
        setRequestId('');
      } else {
        setError(response.data.error || 'Failed to fetch log file');
      }
      } catch (err) {
        clearInterval(progressInterval);
        console.error('Error fetching log file:', err);
        setError(err.response?.data?.error || err.message || 'Failed to fetch log file');
        setLogFileProgress('');
      } finally {
        setLogFileLoading(false);
      }
    } catch (err) {
      console.error('Error in fetchLogFile:', err);
      setError('Failed to fetch log file');
      setLogFileProgress('');
      setLogFileLoading(false);
    }
  }, [getActiveDatabase, requestId]);

  const fetchOutputFile = useCallback(async () => {
    try {
      if (!outputRequestId.trim()) {
        setError('Please enter a Request ID.');
        return;
      }

      const activeDb = getActiveDatabase();

      if (!activeDb) {
        setError('No active database found. Please connect to a database first.');
        return;
      }

      // Load long-running API service for output file fetching
      const { apiLongRunning } = await import('../services/api.js');

      setOutputFileLoading(true);
      setError('');
      setSuccess('');
      setOutputFileProgress('Initializing output file fetch...');

      // Progress simulation
      const progressMessages = [
        'Connecting to Oracle database...',
        'Querying output file path...',
        'Establishing SSH connection...',
        'Downloading file from remote server...',
        'Preparing download...'
      ];

      let messageIndex = 0;
      const progressInterval = setInterval(() => {
        if (messageIndex < progressMessages.length - 1) {
          setOutputFileProgress(progressMessages[messageIndex]);
          messageIndex++;
        }
      }, 2000);

      try {
        console.log('Debug - Database ID:', activeDb.id);
        console.log('Debug - Output Request ID:', outputRequestId.trim());

        // Call backend API to fetch output file with longer timeout
        const response = await apiLongRunning.post('/api/auth/fetch-output-file/', {
          database_id: activeDb.id,
          request_id: outputRequestId.trim()
        });

        clearInterval(progressInterval);
        setOutputFileProgress('File retrieved successfully!');

      if (response.data.success) {
        // Create a blob and download the file
        const blob = new Blob([response.data.content], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = response.data.filename || `outputfile_${outputRequestId}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        setSuccess(`Output file for Request ID ${outputRequestId} downloaded successfully!`);
        setShowOutputFileModal(false);
        setOutputRequestId('');
      } else {
        setError(response.data.error || 'Failed to fetch output file');
      }
      } catch (err) {
        clearInterval(progressInterval);
        console.error('Error fetching output file:', err);
        setError(err.response?.data?.error || err.message || 'Failed to fetch output file');
        setOutputFileProgress('');
      } finally {
        setOutputFileLoading(false);
      }
    } catch (err) {
      console.error('Error in fetchOutputFile:', err);
      setError('Failed to fetch output file');
      setOutputFileProgress('');
      setOutputFileLoading(false);
    }
  }, [getActiveDatabase, outputRequestId]);

  const fetchFndloadTypes = useCallback(async () => {
    try {
      const { apiLdt } = await import('../services/api.js');
      const response = await apiLdt.get('/api/auth/get-fndload-types/');

      if (response.data.success) {
        setFndloadTypes(response.data.fndload_types);
        console.log('FNDLOAD types loaded:', response.data.fndload_types);
      } else {
        setError(response.data.error || 'Failed to fetch FNDLOAD types');
      }
    } catch (err) {
      console.error('Error fetching FNDLOAD types:', err);
      setError('Failed to fetch FNDLOAD types');
    }
  }, []);

  const executeFndloadCommand = useCallback(async () => {
    try {
      if (!selectedFndloadType) {
        setLdtError('Please select an FNDLOAD type.');
        return;
      }

      const activeDb = getActiveDatabase();

      if (!activeDb) {
        setLdtError('No active database found. Please connect to a database first.');
        return;
      }

      // Validate all required inputs are filled
      const requiredInputs = getRequiredInputsForType(selectedFndloadType);
      for (const input of requiredInputs) {
        if (!ldtInputs[input] || !ldtInputs[input].trim()) {
          setLdtError(`Please enter ${input}`);
          return;
        }
      }

      if (!ldtInputs.ldt_file || !ldtInputs.ldt_file.trim()) {
        setLdtError('Please enter LDT filename');
        return;
      }

      const { apiLdt } = await import('../services/api.js');

      setLdtLoading(true);
      setLdtError(null);
      setLdtProgress('Executing FNDLOAD command...');

      const response = await apiLdt.post('/api/auth/execute-fndload-command/', {
        fndload_type: selectedFndloadType,
        inputs: ldtInputs,
        database_id: activeDb.id
      });

      if (response.data.success) {
        setSuccess(response.data.message);
        setLdtProgress('');

        // Download the LDT file
        if (response.data.ldt_filename) {
          const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';
          const downloadUrl = `${API_BASE_URL}/api/auth/download-ldt/${encodeURIComponent(response.data.ldt_filename)}`;
          console.log('Downloading LDT file from:', downloadUrl);

          try {
            // Use the same apiLdt instance to download the file
            const { apiLdt } = await import('../services/api.js');
            const downloadResponse = await apiLdt.get(`/api/auth/download-ldt/${encodeURIComponent(response.data.ldt_filename)}`, {
              responseType: 'blob'
            });

            // Create blob and download
            const blob = new Blob([downloadResponse.data]);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = response.data.ldt_filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            setSuccess(`LDT file ${response.data.ldt_filename} downloaded successfully!`);
          } catch (downloadError) {
            console.error('Download error:', downloadError);
            setLdtError(`Failed to download file: ${downloadError.message}`);
          }
        }

        // Close modals and reset form
        setShowLdtFormModal(false);
        setShowLdtModal(false);
        setSelectedFndloadType('');
        setLdtInputs({});
        setLdtError(null);
      } else {
        setLdtError(response.data.error || 'Failed to execute FNDLOAD command');
        setLdtProgress('');
      }
    } catch (err) {
      console.error('Error executing FNDLOAD command:', err);
      setLdtError(err.response?.data?.error || err.message || 'Failed to execute FNDLOAD command');
      setLdtProgress('');
    } finally {
      setLdtLoading(false);
    }
  }, [getActiveDatabase, selectedFndloadType, ldtInputs]);

  // Get required inputs for selected FNDLOAD type
  const getRequiredInputsForType = useCallback((fndloadType) => {
    const inputMapping = {
      "Request Group": ["REQUEST_GROUP_NAME", "APPLICATION_SHORT_NAME"],
      "Concurrent Program": ["CONCURRENT_PROGRAM_NAME", "APPLICATION_SHORT_NAME"],
      "Value Set": ["FLEX_VALUE_SET_NAME"],
      "Descriptive Flexfields": ["DESCRIPTIVE_FLEXFIELD_NAME", "APPLICATION_SHORT_NAME"],
      "Lookup": ["LOOKUP_TYPE", "APPLICATION_SHORT_NAME"],
      "Menu": ["MENU_NAME"],
      "Request Sets": ["REQUEST_SET_NAME"],
      "Responsibility": ["RESPONSIBILITY_KEY", "APPLICATION_SHORT_NAME"],
      "Form Personalization": ["FUNCTION_NAME"],
      "Form Definition": ["FORM_NAME", "APPLICATION_SHORT_NAME"],
      "Form Functions": ["FUNCTION_NAME", "FUNCTION_APP_SHORT_NAME"],
      "Message": ["MESSAGE_NAME", "APPLICATION_SHORT_NAME"],
      "Alerts": ["ALERT_NAME", "APPLICATION_SHORT_NAME"]
    };
    return inputMapping[fndloadType] || [];
  }, []);

  // Load FNDLOAD types when component mounts
  useEffect(() => {
    fetchFndloadTypes();
  }, [fetchFndloadTypes]);

  const fetchAlertLogsFromServer = useCallback(async () => {
    try {
      const activeDb = getActiveDatabase();

      if (!activeDb) {
        setError('No active database found. Please connect to a database first.');
        return;
      }

      const numLines = parseInt(alertLogsLines);
      if (isNaN(numLines) || numLines <= 0) {
        setError('Please enter a valid positive number for lines to fetch.');
        return;
      }

      if (numLines > 10000) {
        setError('Maximum 10,000 lines can be fetched at once.');
        return;
      }

      // Load long-running API service for alert logs fetching
      const { apiLongRunning } = await import('../services/api.js');

      setAlertLogsLoading(true);
      setError(null);

      // Call backend API to fetch alert logs with longer timeout
      const response = await apiLongRunning.post('/api/auth/fetch-alert-logs/', {
        database_id: activeDb.id,
        lines: numLines
      });

      if (response.data.success) {
        // Display the content in the modal instead of downloading
        setAlertLogsContent(response.data.content);
        setShowAlertLogsResults(true);
        setSuccess(`Alert logs (${numLines} lines) fetched successfully from ${activeDb.db_name}`);
      } else {
        setError(response.data.error || 'Failed to fetch alert logs');
      }
    } catch (err) {
      console.error('Error fetching alert logs:', err);
      setError(err.response?.data?.error || err.message || 'Failed to fetch alert logs');
    } finally {
      setAlertLogsLoading(false);
    }
  }, [getActiveDatabase, alertLogsLines]);

  // Analyze alert logs using AI
  const analyzeAlertLogs = useCallback(async () => {
    try {
      if (!alertLogsContent) {
        setError('No alert logs to analyze. Please fetch logs first.');
        return;
      }

      // Load long-running API service for analysis
      const { apiLongRunning } = await import('../services/api.js');

      setAnalyzingLogs(true);
      setError(null);
      setSuccess('AI analysis in progress... This may take up to 60 seconds.');

      // Call backend API to analyze alert logs with longer timeout
      const response = await apiLongRunning.post('/api/auth/analyze-alert-logs/', {
        content: alertLogsContent,
        lines: alertLogsLines
      });

      if (response.data.success) {
        setAlertLogsAnalysis(response.data.analysis);
        setShowAnalysis(true);
        setSuccess('AI analysis completed successfully!');
      } else {
        setError(response.data.error || 'Failed to analyze alert logs');
      }
    } catch (err) {
      console.error('Error analyzing alert logs:', err);
      if (err.code === 'ECONNABORTED') {
        setError('Analysis is taking longer than expected. Please try again or contact support.');
      } else {
        setError(err.response?.data?.error || err.message || 'Failed to analyze alert logs');
      }
    } finally {
      setAnalyzingLogs(false);
    }
  }, [alertLogsContent, alertLogsLines]);

  // Mark update as read via API
  const markUpdateAsRead = useCallback(async (updateId) => {
    try {
      if (!apiRef.current) {
        const { default: api } = await import('../services/api.js');
        apiRef.current = api;
      }

      // Mark as read via API
      const response = await apiRef.current.post(`/api/auth/dba/updates/${updateId}/read/`);
      
      if (response.data.success) {
        // Update local state to reflect read status
        setDbaUpdates(prev => 
          prev.map(update => 
            update.id === updateId ? { ...update, is_read: true } : update
          )
        );
        console.log('✅ Update marked as read:', updateId);
      }
    } catch (err) {
      console.error('❌ Failed to mark update as read:', err);
    }
  }, []);

  // Dismiss/close update via API
  const dismissUpdate = useCallback(async (updateId, event) => {
    // Prevent triggering markUpdateAsRead when clicking dismiss button
    if (event) {
      event.stopPropagation();
    }

    try {
      if (!apiRef.current) {
        const { default: api } = await import('../services/api.js');
        apiRef.current = api;
      }

      // Dismiss update via API
      const response = await apiRef.current.post(`/api/auth/dba/updates/${updateId}/dismiss/`);

      if (response.data.success) {
        // Remove dismissed update from local state
        setDbaUpdates(prev => prev.filter(update => update.id !== updateId));
        console.log('✅ Update dismissed:', updateId);
      }
    } catch (err) {
      console.error('❌ Failed to dismiss update:', err);
    }
  }, []);

  // Clear all updates via API
  const clearAllUpdates = useCallback(async () => {
    if (dbaUpdates.length === 0) return;

    const confirmClear = window.confirm(`Are you sure you want to clear all ${dbaUpdates.length} notification(s)?`);
    if (!confirmClear) return;

    try {
      if (!apiRef.current) {
        const { default: api } = await import('../services/api.js');
        apiRef.current = api;
      }

      // Clear all updates via API
      const response = await apiRef.current.post('/api/auth/dba/updates/clear-all/');

      if (response.data.success) {
        // Clear all updates from local state
        setDbaUpdates([]);
        console.log('✅ All updates cleared');
      }
    } catch (err) {
      console.error('❌ Failed to clear all updates:', err);
      alert('Failed to clear notifications. Please try again.');
    }
  }, [dbaUpdates.length]);

  // Format timestamp for updates
  const formatUpdateTime = (timestamp) => {
    const now = new Date();
    const updateTime = new Date(timestamp);
    const diff = now - updateTime;
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  // Auto-hide success/error messages after 5 seconds
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  // Auto-close modal after successful connection
  useEffect(() => {
    if (success && connectedDatabases.size > 0) {
      const timer = setTimeout(() => {
        setShowDatabaseModal(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [success, connectedDatabases.size]);

  // Close modal on escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setShowDatabaseModal(false);
        setShowUpdatesModal(false);
      }
    };
    
    if (showDatabaseModal || showUpdatesModal) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [showDatabaseModal, showUpdatesModal]);

  return (
    <DashboardContainer>
      <Header>
        <Logo>
          <img src={gbLogo} alt="GapBlue Software Labs" className="logo-image" />
        </Logo>

        <HeaderRight>
          <ConcurrentSessionIndicator />
          <UserMenuContainer className="user-menu-container">
            <UserMenuButton
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              isOpen={userMenuOpen}
            >
              <div className="avatar">
                {user?.first_name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="user-info">
                <div className="name">{user?.first_name} {user?.last_name}</div>
                <div className="role">Developer</div>
              </div>
              <ChevronDown size={16} className="chevron" />
            </UserMenuButton>

            {userMenuOpen && (
              <UserDropdown>
                <button className="dropdown-item logout" onClick={handleLogout}>
                  <LogOut className="icon" />
                  Logout
                </button>
              </UserDropdown>
            )}
          </UserMenuContainer>
        </HeaderRight>
      </Header>

      <NavigationSection>
        <Navigation>
          <div 
            className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            <Home className="icon" />
            Home
          </div>
          <div 
            className={`nav-item ${activeTab === 'log' ? 'active' : ''}`}
            onClick={() => setActiveTab('log')}
          >
            <Activity className="icon" />
            Log&Reports
          </div>
        </Navigation>
      </NavigationSection>

      <MainContent>
        {success && (
          <div style={{
            background: 'linear-gradient(135deg, #d1fae5, #a7f3d0)',
            color: '#065f46',
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '24px',
            border: '1px solid #10b981'
          }}>
            {success}
          </div>
        )}
        {error && (
          <div style={{
            background: 'linear-gradient(135deg, #fecaca, #fca5a5)',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '24px',
            border: '1px solid #ef4444'
          }}>
            {error}
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'home' && (
          <>
      <StatsGrid>
        <StatCard 
          color={connectedDatabases.size > 0 ? "#059669" : "#6b7280"} 
          clickable={true}
          onClick={() => setShowDatabaseModal(true)}
        >
          <div className="icon">
            {connectedDatabases.size > 0 ? <Wifi size={24} /> : <Database size={24} />}
          </div>
          <div className="content">
            <p className="title">
              {connectedDatabases.size > 0 ? 'Database Connected' : 'Connect to Database'}
            </p>
            <p className="value">
              {connectedDatabases.size > 0 
                ? `${connectedDatabases.size} Connected`
                : `${databases.length} Available`
              }
            </p>
            {getActiveDatabase() && (
              <p className="subtitle" title={getActiveDatabase()?.db_name}>
                {getActiveDatabase()?.db_name || 'Connected Database'}
              </p>
            )}
          </div>
        </StatCard>
        
        <StatCard
          color="#3b82f6"
          clickable={true}
          onClick={() => setShowBounceRequestsModal(true)}
        >
          <div className="icon">
            <MessageCircle size={24} />
          </div>
          <div className="content">
            <p className="title">Bounce Requests</p>
          </div>
        </StatCard>
        
        <StatCard 
          color="#f59e0b" 
          clickable={true}
          onClick={() => setShowUpdatesModal(true)}
        >
          <div className="icon">
            <Bell size={24} />
          </div>
          <div className="content">
            <p className="title">DBA Updates</p>
            <p className="value">{dbaUpdates.length}</p>
            {dbaUpdates.length > 0 && (
              <p className="subtitle" style={{ fontSize: '12px', color: '#9ca3af', margin: '4px 0 0 0' }}>
                {dbaUpdates.filter(update => !update.is_read).length} unread
              </p>
            )}
          </div>
        </StatCard>
        
      </StatsGrid>
        </>
      )}

      {/* Log&Reports Tab Content */}
      {activeTab === 'log' && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '20px',
          marginTop: '24px'
        }}>
          {/* Card 1 - Alert Logs */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(59, 130, 246, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onClick={handleFetchAlertLogs}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(59, 130, 246, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(59, 130, 246, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(59, 130, 246, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)'
              }}>
                <Activity size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Alert Logs
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Real-time database monitoring
                </p>
              </div>
            </div>
          </div>

          {/* Card 2 - Log File */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(239, 68, 68, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onClick={handleLogFileClick}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(239, 68, 68, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)'
              }}>
                <FileText size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Log Files
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  System log file management
                </p>
              </div>
            </div>
          </div>

          {/* Card 3 - Out File */}
          <div
          onClick={() => {
            if (connectedDatabases.size === 0) {
              setError('Please connect to a database first.');
              return;
            }
            setShowOutputFileModal(true);
          }}
          style={{
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(139, 92, 246, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(139, 92, 246, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(139, 92, 246, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(139, 92, 246, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(139, 92, 246, 0.25)'
              }}>
                <Upload size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Output Files
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Database output management
                </p>
              </div>
            </div>
          </div>

          {/* Card 4 - LDT Files */}
          <div
          onClick={() => {
            if (connectedDatabases.size === 0) {
              setError('Please connect to a database first.');
              return;
            }
            setShowLdtModal(true);
          }}
          style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(16, 185, 129, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
              }}>
                <Archive size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  LDT Files
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Data transfer file management
                </p>
              </div>
            </div>
          </div>

          {/* Card 5 - Packages */}
          <div
            onClick={() => {
              console.log('🎯 Package card clicked!');
              setShowPackageModal(true);
            }}
            style={{
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(245, 158, 11, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(245, 158, 11, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(245, 158, 11, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(245, 158, 11, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)'
              }}>
                <Package size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Packages
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Database package definitions
                </p>
              </div>
            </div>
          </div>

          {/* Card 6 - Views */}
          <div
            onClick={() => {
              console.log('🎯 Views card clicked!');
              setShowViewsModal(true);
            }}
            style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(16, 185, 129, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #6b7280, #4b5563)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(107, 114, 128, 0.25)'
              }}>
                <Eye size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Views
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Database view definitions
                </p>
              </div>
            </div>
          </div>

          {/* Card 7 - File Export */}
          <div
            onClick={() => setShowModuleExportModal(true)}
            style={{
            background: 'linear-gradient(135deg, rgba(5, 150, 105, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(5, 150, 105, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(5, 150, 105, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(5, 150, 105, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(5, 150, 105, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #059669, #047857)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)'
              }}>
                <Database size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  File Export
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Export data in various formats
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      </MainContent>

      {/* Modals */}
      {showDatabaseModal && (
        <ModalOverlay onClick={(e) => e.target === e.currentTarget && setShowDatabaseModal(false)}>
          <ModalContent>
            <ModalHeader>
              <h2>
                <div className="icon">
                  <Database size={20} />
                </div>
                Database Connections
              </h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <RefreshButton onClick={fetchUserDatabases} disabled={loading}>
                  <RotateCw size={14} />
                  {loading ? 'Loading...' : 'Refresh'}
                </RefreshButton>
                <CloseButton onClick={() => setShowDatabaseModal(false)}>
                  <X size={20} />
                </CloseButton>
              </div>
            </ModalHeader>
            
            <ModalBody>
              {connectedDatabases.size > 0 && (
                <ConnectionStatus connected={true}>
                  <Wifi className="status-icon" />
                  <div className="status-text">
                    <div className="title">Connected to {connectedDatabases.size} database{connectedDatabases.size > 1 ? 's' : ''}</div>
                    <div className="subtitle">
                      {Array.from(connectedDatabases).map(id => 
                        databases.find(db => db.id === id)?.db_name
                      ).filter(Boolean).join(', ')}
                    </div>
                  </div>
                </ConnectionStatus>
              )}
              
              {success && <SuccessMessage>{success}</SuccessMessage>}
              {error && <ErrorMessage>{error}</ErrorMessage>}
              
              {loading ? (
                <LoadingMessage>Loading your databases...</LoadingMessage>
              ) : databases.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px', color: '#6b7280' }}>
                  <Database size={48} style={{ margin: '0 auto 16px', opacity: 0.5 }} />
                  <h3 style={{ margin: '0 0 8px 0', fontSize: '18px' }}>No Databases Found</h3>
                  <p style={{ margin: 0, fontSize: '14px' }}>No databases found for your client. Please contact your administrator.</p>
                </div>
              ) : (
                <DatabaseGrid>
                  {databases.map((database) => {
                    const isConnected = connectedDatabases.has(database.id);
                    const isConnecting = connectingDatabases.has(database.id);
                    
                    return (
                      <DatabaseCard key={database.id} connected={isConnected}>
                        <div className="db-header">
                          <div className="db-info">
                            <h4>
                              <Server className="db-icon" />
                              {database.db_name}
                            </h4>
                            <div className="client">{database.client_name}</div>
                          </div>
                          <div className={`status ${isConnected ? 'connected' : 'disconnected'}`}>
                            <div className="status-dot" />
                            {isConnected ? 'Connected' : 'Available'}
                          </div>
                        </div>
                        
                        <div className="db-details">
                          {database.db_hostname && (
                            <div className="detail">
                              <span className="label">Host:</span>
                              <span className="value">{database.db_hostname}</span>
                            </div>
                          )}
                          {database.service_name && (
                            <div className="detail">
                              <span className="label">Service:</span>
                              <span className="value">{database.service_name}</span>
                            </div>
                          )}
                          {database.port && (
                            <div className="detail">
                              <span className="label">Port:</span>
                              <span className="value">{database.port}</span>
                            </div>
                          )}
                          <div className="detail">
                            <span className="label">Type:</span>
                            <span className="value">{database.db_type || 'Oracle'}</span>
                          </div>
                        </div>
                        
                        <div className="db-actions">
                          {isConnected ? (
                            <ConnectButton 
                              className="disconnect"
                              onClick={() => handleDisconnect(database)}
                            >
                              <WifiOff size={16} />
                              Disconnect
                            </ConnectButton>
                          ) : (
                            <ConnectButton 
                              className="connect"
                              onClick={() => handleConnect(database)}
                              disabled={isConnecting}
                            >
                              {isConnecting ? (
                                <>
                                  <RotateCw size={16} className="animate-spin" />
                                  Connecting...
                                </>
                              ) : (
                                <>
                                  <Wifi size={16} />
                                  Connect
                                </>
                              )}
                            </ConnectButton>
                          )}
                        </div>
                      </DatabaseCard>
                    );
                  })}
                </DatabaseGrid>
              )}
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}
      
        {/* CPU Monitoring and Additional Cards Grid */}
        {activeTab === 'home' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '24px',
            marginTop: '24px',
            padding: '0 32px'
          }}>
            {/* CPU Utilization Chart - Left 50% */}
            <CpuUtilizationChart 
              connectedDatabase={connectedDatabases}
              databases={databases}
            />
            
            {/* EBS Responsibilities Card - Right 50% */}
            <EBSResponsibilities 
              user={user}
              connectedDatabase={connectedDatabases}
              databases={databases}
            />
          </div>
        )}
        
        {/* Blocking Sessions Card Row */}
        {activeTab === 'home' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
            gap: '24px',
            marginTop: '24px',
            padding: '0 32px',
            marginBottom: '32px'
          }}>
            {/* Blocking Sessions Card - Left 50% */}
            <BlockingSessionsCard
              connectedDatabase={connectedDatabases}
              databases={databases}
              user={user}
            />
            
            {/* Active Sessions Card - Right 50% */}
            <SQLExecutionTrendingCard
              user={user}
              connectedDatabase={connectedDatabases}
              databases={databases}
            />
          </div>
        )}

      
      {/* DBA Updates Modal */}
      {showUpdatesModal && (
        <ModalOverlay onClick={(e) => e.target === e.currentTarget && setShowUpdatesModal(false)}>
          <ModalContent>
            <ModalHeader>
              <h2>
                <div className="icon">
                  <Bell size={20} />
                </div>
                DBA Updates & Notifications
              </h2>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  onClick={fetchDBAUpdates}
                  disabled={loadingUpdates}
                  style={{
                    width: '40px',
                    height: '40px',
                    border: 'none',
                    background: 'transparent',
                    borderRadius: '8px',
                    cursor: loadingUpdates ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s ease',
                    opacity: loadingUpdates ? 0.7 : 1
                  }}
                  onMouseEnter={(e) => {
                    if (!loadingUpdates) {
                      e.target.style.background = 'rgba(255, 255, 255, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'transparent';
                  }}
                  title="Refresh updates"
                >
                  <RotateCw
                    size={18}
                    color="white"
                    style={{
                      animation: loadingUpdates ? 'spin 1s linear infinite' : 'none'
                    }}
                  />
                </button>
                <CloseButton onClick={() => setShowUpdatesModal(false)}>
                  <X size={20} />
                </CloseButton>
              </div>
            </ModalHeader>
            
            <ModalBody>
              {loadingUpdates ? (
                <LoadingMessage>Loading updates...</LoadingMessage>
              ) : dbaUpdates.length === 0 ? (
                <EmptyState>
                  <Bell className="icon" />
                  <h3 className="title">No Updates Available</h3>
                  <p className="subtitle">
                    No updates from your database administrators yet. You'll see important notifications here when they're sent.
                  </p>
                </EmptyState>
              ) : (
                <div>
                  <div style={{
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <div style={{
                      color: '#64748b',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <Activity size={16} />
                      {dbaUpdates.length} total update{dbaUpdates.length !== 1 ? 's' : ''} • {dbaUpdates.filter(update => !update.is_read).length} unread
                    </div>
                    <button
                      onClick={clearAllUpdates}
                      disabled={loadingUpdates}
                      style={{
                        padding: '6px 12px',
                        border: '1px solid #e5e7eb',
                        background: 'white',
                        color: '#64748b',
                        borderRadius: '6px',
                        cursor: loadingUpdates ? 'not-allowed' : 'pointer',
                        fontSize: '12px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.2s ease',
                        opacity: loadingUpdates ? 0.5 : 1
                      }}
                      onMouseEnter={(e) => {
                        if (!loadingUpdates) {
                          e.target.style.background = '#fef2f2';
                          e.target.style.borderColor = '#fecaca';
                          e.target.style.color = '#dc2626';
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.background = 'white';
                        e.target.style.borderColor = '#e5e7eb';
                        e.target.style.color = '#64748b';
                      }}
                      title="Clear all notifications"
                    >
                      <X size={12} />
                      Clear All
                    </button>
                  </div>

                  {dbaUpdates.map((update) => (
                    <div key={update.id} style={{
                      background: 'white',
                      border: '1px solid #e5e7eb',
                      borderRadius: '12px',
                      padding: '20px',
                      marginBottom: '16px',
                      transition: 'all 0.2s ease',
                      cursor: 'pointer',
                      opacity: update.is_read ? 0.8 : 1,
                      borderLeft: update.is_read ? '4px solid #e5e7eb' : '4px solid #3b82f6'
                    }}
                    onClick={() => markUpdateAsRead(update.id)}
                    onMouseEnter={(e) => {
                      e.target.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.08)';
                      e.target.style.transform = 'translateY(-1px)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.boxShadow = 'none';
                      e.target.style.transform = 'translateY(0)';
                    }}>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: '12px'
                      }}>
                        <div style={{ flex: 1 }}>
                          <h4 style={{
                            color: '#1f2937',
                            fontSize: '16px',
                            fontWeight: '600',
                            margin: '0 0 4px 0',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                          }}>
                            <Server size={16} />
                            {update.client_name} - {update.instance_name}
                            {!update.is_read && (
                              <span style={{
                                width: '8px',
                                height: '8px',
                                background: '#3b82f6',
                                borderRadius: '50%',
                                marginLeft: '4px'
                              }} />
                            )}
                          </h4>
                          <div style={{
                            color: '#64748b',
                            fontSize: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            <Activity size={12} />
                            {formatUpdateTime(update.created_at)} • By {update.sent_by_name}
                          </div>
                        </div>
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'flex-start', 
                          gap: '8px' 
                        }}>
                          <div style={{
                            padding: '4px 8px',
                            borderRadius: '12px',
                            fontSize: '10px',
                            fontWeight: '600',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                          ...(update.update_type === 'maintenance' && {
                            background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
                            color: '#92400e',
                            border: '1px solid #f59e0b'
                          }),
                          ...(update.update_type === 'outage' && {
                            background: 'linear-gradient(135deg, #fecaca, #fca5a5)',
                            color: '#991b1b',
                            border: '1px solid #ef4444'
                          }),
                          ...(update.update_type === 'info' && {
                            background: 'linear-gradient(135deg, #dbeafe, #bfdbfe)',
                            color: '#1e40af',
                            border: '1px solid #3b82f6'
                          }),
                          ...(update.update_type === 'resolved' && {
                            background: 'linear-gradient(135deg, #d1fae5, #a7f3d0)',
                            color: '#065f46',
                            border: '1px solid #10b981'
                          })
                        }}>
                          {update.update_type}
                        </div>
                        <button
                          onClick={(e) => dismissUpdate(update.id, e)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#9ca3af',
                            cursor: 'pointer',
                            padding: '4px',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.target.style.background = 'rgba(239, 68, 68, 0.1)';
                            e.target.style.color = '#ef4444';
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.background = 'transparent';
                            e.target.style.color = '#9ca3af';
                          }}
                          title="Dismiss this update"
                        >
                          <X size={14} />
                        </button>
                        </div>
                      </div>
                      <p style={{
                        color: '#374151',
                        fontSize: '14px',
                        lineHeight: '1.6',
                        margin: '0'
                      }}>
                        {update.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* Alert Logs Modal */}
      {showAlertLogsModal && (
        <ModalOverlay onClick={() => {
          setShowAlertLogsModal(false);
          setShowAlertLogsResults(false);
          setAlertLogsContent('');
          setAlertLogsAnalysis('');
          setShowAnalysis(false);
          setAnalyzingLogs(false);
        }}>
          <ModalContent onClick={(e) => e.stopPropagation()} style={{ 
            maxWidth: showAlertLogsResults ? '900px' : '600px',
            height: showAlertLogsResults ? '650px' : 'auto',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(20px)',
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.8))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            <ModalHeader style={{
              padding: '20px 32px',
              borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
              background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
              borderRadius: '20px 20px 0 0',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(59, 130, 246, 0.25)'
                }}>
                  <Activity size={18} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '18px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Alert Logs {showAlertLogsResults ? `(${alertLogsLines} lines)` : ''}
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '12px', fontWeight: '500' }}>
                    {getActiveDatabase() &&
                      `From: ${getActiveDatabase()?.db_name || 'Connected Database'}`
                    }
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAlertLogsModal(false);
                  setShowAlertLogsResults(false);
                  setAlertLogsContent('');
                  setAlertLogsAnalysis('');
                  setShowAnalysis(false);
                  setAnalyzingLogs(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '8px',
                  cursor: 'pointer',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6b7280',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = '#f3f4f6';
                  e.target.style.color = '#111827';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'none';
                  e.target.style.color = '#6b7280';
                }}
              >
                <X size={20} />
              </button>
            </ModalHeader>
            
            <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ padding: '20px 32px 16px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {!showAlertLogsResults ? (
                  <>
                    <div style={{ marginBottom: '32px' }}>
                      <label style={{
                        display: 'block',
                        fontSize: '16px',
                        fontWeight: '700',
                        color: '#111827',
                        marginBottom: '12px',
                        letterSpacing: '-0.01em'
                      }}>
                        Lines to Fetch
                      </label>
                      <input
                        type="number"
                        value={alertLogsLines}
                        onChange={(e) => setAlertLogsLines(e.target.value)}
                        placeholder="Enter lines (1-10000)"
                        min="1"
                        max="10000"
                        style={{
                          width: '100%',
                          padding: '16px 20px',
                          border: '2px solid rgba(226, 232, 240, 0.6)',
                          borderRadius: '12px',
                          fontSize: '16px',
                          fontWeight: '500',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          outline: 'none',
                          background: 'rgba(248, 250, 252, 0.5)',
                          backdropFilter: 'blur(10px)'
                        }}
                        onFocus={(e) => {
                          e.target.style.borderColor = '#3b82f6';
                          e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)';
                          e.target.style.background = 'rgba(255, 255, 255, 0.8)';
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = 'rgba(226, 232, 240, 0.6)';
                          e.target.style.boxShadow = 'none';
                          e.target.style.background = 'rgba(248, 250, 252, 0.5)';
                        }}
                      />
                    </div>


                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <button
                        onClick={fetchAlertLogsFromServer}
                        disabled={alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0}
                        style={{
                          padding: '16px 32px',
                          border: 'none',
                          borderRadius: '12px',
                          background: alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0 
                            ? '#9ca3af' 
                            : 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                          color: 'white',
                          fontSize: '16px',
                          fontWeight: '700',
                          cursor: alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0 
                            ? 'not-allowed' 
                            : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          boxShadow: alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0 
                            ? 'none' 
                            : '0 8px 20px rgba(59, 130, 246, 0.3)',
                          minWidth: '180px',
                          justifyContent: 'center'
                        }}
                        onMouseEnter={(e) => {
                          if (!alertLogsLoading && alertLogsLines && parseInt(alertLogsLines) > 0) {
                            e.target.style.transform = 'translateY(-2px) scale(1.02)';
                            e.target.style.boxShadow = '0 12px 25px rgba(59, 130, 246, 0.4)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!alertLogsLoading && alertLogsLines && parseInt(alertLogsLines) > 0) {
                            e.target.style.transform = 'translateY(0) scale(1)';
                            e.target.style.boxShadow = '0 8px 20px rgba(59, 130, 246, 0.3)';
                          }
                        }}
                      >
                        {alertLogsLoading && (
                          <div style={{
                            width: '18px',
                            height: '18px',
                            border: '2px solid #ffffff40',
                            borderTop: '2px solid #ffffff',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite'
                          }} />
                        )}
                        {alertLogsLoading ? 'Fetching...' : 'Fetch Logs'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>

                    {analyzingLogs ? (
                      <div style={{
                        background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                        border: '1px solid #7dd3fc',
                        borderRadius: '12px',
                        padding: '32px',
                        marginBottom: '12px',
                        height: '420px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '16px',
                        color: '#0369a1'
                      }}>
                        <div style={{
                          width: '48px',
                          height: '48px',
                          border: '4px solid #bae6fd',
                          borderTop: '4px solid #0369a1',
                          borderRadius: '50%',
                          animation: 'spin 1s linear infinite',
                          marginBottom: '24px'
                        }} />
                        <h3 style={{
                          fontSize: '20px',
                          fontWeight: '700',
                          margin: '0 0 12px 0',
                          color: '#0c4a6e'
                        }}>
                          🤖 AI Analysis in Progress
                        </h3>
                        <p style={{
                          fontSize: '14px',
                          color: '#0369a1',
                          textAlign: 'center',
                          margin: '0 0 16px 0',
                          lineHeight: '1.5'
                        }}>
                          Our AI is analyzing {alertLogsLines} lines of Oracle alert logs...<br/>
                          This may take up to 60 seconds for detailed analysis.
                        </p>
                        <div style={{
                          background: 'rgba(14, 165, 233, 0.1)',
                          borderRadius: '8px',
                          padding: '12px 16px',
                          fontSize: '12px',
                          color: '#0c4a6e',
                          textAlign: 'center'
                        }}>
                          💡 The AI will provide detailed insights about errors, performance issues, and recommendations
                        </div>
                      </div>
                    ) : !showAnalysis ? (
                      <div style={{
                        background: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '12px',
                        padding: '16px',
                        marginBottom: '12px',
                        height: '420px',
                        overflowY: 'auto',
                        fontFamily: 'monospace',
                        fontSize: '13px',
                        lineHeight: '1.5',
                        boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.3)'
                      }}>
                        <pre style={{ 
                          color: '#e5e7eb', 
                          margin: 0, 
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word'
                        }}>
                          {alertLogsContent || 'No content available'}
                        </pre>
                      </div>
                    ) : (
                      <div style={{
                        background: 'linear-gradient(135deg, #f8fafc, #ffffff)',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '16px',
                        marginBottom: '12px',
                        height: '420px',
                        overflowY: 'auto',
                        fontSize: '14px',
                        lineHeight: '1.6',
                        boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.05)'
                      }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          marginBottom: '16px',
                          paddingBottom: '12px',
                          borderBottom: '2px solid #e2e8f0'
                        }}>
                          <div style={{
                            width: '24px',
                            height: '24px',
                            background: 'linear-gradient(135deg, #10b981, #059669)',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white'
                          }}>
                            <Activity size={14} />
                          </div>
                          <h4 style={{ margin: 0, color: '#111827', fontSize: '16px', fontWeight: '700' }}>
                            AI Analysis Results
                          </h4>
                          <button
                            onClick={() => setShowAnalysis(false)}
                            style={{
                              marginLeft: 'auto',
                              background: 'none',
                              border: '1px solid #d1d5db',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              fontSize: '12px',
                              color: '#6b7280',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.background = '#f3f4f6';
                              e.target.style.color = '#374151';
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.background = 'none';
                              e.target.style.color = '#6b7280';
                            }}
                          >
                            View Logs
                          </button>
                        </div>
                        <div style={{ 
                          color: '#374151',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word'
                        }}>
                          {alertLogsAnalysis || 'Analysis not available'}
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexShrink: 0 }}>
                      <button
                        onClick={() => {
                          setShowAlertLogsResults(false);
                          setAlertLogsContent('');
                          setShowAnalysis(false);
                          setAlertLogsAnalysis('');
                        }}
                        style={{
                          padding: '12px 20px',
                          border: '1px solid #e5e7eb',
                          borderRadius: '10px',
                          background: 'white',
                          color: '#374151',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.background = '#f8fafc';
                          e.target.style.borderColor = '#3b82f6';
                          e.target.style.color = '#3b82f6';
                          e.target.style.transform = 'translateY(-1px)';
                          e.target.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.15)';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.background = 'white';
                          e.target.style.borderColor = '#e5e7eb';
                          e.target.style.color = '#374151';
                          e.target.style.transform = 'translateY(0)';
                          e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.08)';
                        }}
                      >
                        Fetch New Logs
                      </button>
                      <button
                        onClick={analyzeAlertLogs}
                        disabled={analyzingLogs || !alertLogsContent}
                        style={{
                          padding: '12px 20px',
                          border: 'none',
                          borderRadius: '10px',
                          background: analyzingLogs || !alertLogsContent 
                            ? '#9ca3af' 
                            : 'linear-gradient(135deg, #10b981, #059669)',
                          color: 'white',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: analyzingLogs || !alertLogsContent 
                            ? 'not-allowed' 
                            : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          boxShadow: analyzingLogs || !alertLogsContent 
                            ? 'none' 
                            : '0 4px 12px rgba(16, 185, 129, 0.25)'
                        }}
                        onMouseEnter={(e) => {
                          if (!analyzingLogs && alertLogsContent) {
                            e.target.style.transform = 'translateY(-1px)';
                            e.target.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.35)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!analyzingLogs && alertLogsContent) {
                            e.target.style.transform = 'translateY(0)';
                            e.target.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)';
                          }
                        }}
                      >
                        {analyzingLogs && (
                          <div style={{
                            width: '16px',
                            height: '16px',
                            border: '2px solid #ffffff40',
                            borderTop: '2px solid #ffffff',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite'
                          }} />
                        )}
                        {analyzingLogs ? 'AI Analyzing...' : 'Analyze'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* Log File Modal */}
      {showLogFileModal && (
        <ModalOverlay onClick={() => {
          setShowLogFileModal(false);
          setRequestId('');
          setLogFileLoading(false);
          setLogFileProgress('');
        }}>
          <ModalContent onClick={(e) => e.stopPropagation()} style={{ 
            maxWidth: '550px',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(20px)',
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.8))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            <ModalHeader style={{
              padding: '24px 32px',
              borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
              background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
              borderRadius: '20px 20px 0 0',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(239, 68, 68, 0.25)'
                }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Fetch Log File
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    {getActiveDatabase() &&
                      `From: ${getActiveDatabase()?.db_name || 'Connected Database'}`
                    }
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowLogFileModal(false);
                  setRequestId('');
                  setLogFileLoading(false);
                  setLogFileProgress('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '8px',
                  cursor: 'pointer',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6b7280',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = '#f3f4f6';
                  e.target.style.color = '#111827';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'none';
                  e.target.style.color = '#6b7280';
                }}
              >
                <X size={20} />
              </button>
            </ModalHeader>
            
            <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ marginBottom: '32px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '16px',
                    fontWeight: '700',
                    color: '#111827',
                    marginBottom: '12px',
                    letterSpacing: '-0.01em'
                  }}>
                    Request ID
                  </label>
                  <input
                    type="text"
                    value={requestId}
                    onChange={(e) => setRequestId(e.target.value)}
                    placeholder="Enter Request ID"
                    style={{
                      width: '100%',
                      padding: '16px 20px',
                      border: '2px solid rgba(226, 232, 240, 0.6)',
                      borderRadius: '12px',
                      fontSize: '16px',
                      fontWeight: '500',
                      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                      outline: 'none',
                      background: 'rgba(248, 250, 252, 0.5)',
                      backdropFilter: 'blur(10px)'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#ef4444';
                      e.target.style.boxShadow = '0 0 0 4px rgba(239, 68, 68, 0.1)';
                      e.target.style.background = 'rgba(255, 255, 255, 0.8)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'rgba(226, 232, 240, 0.6)';
                      e.target.style.boxShadow = 'none';
                      e.target.style.background = 'rgba(248, 250, 252, 0.5)';
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                  <button
                    onClick={fetchLogFile}
                    disabled={logFileLoading || !requestId.trim()}
                    style={{
                      padding: '16px 32px',
                      border: 'none',
                      borderRadius: '12px',
                      background: logFileLoading || !requestId.trim()
                        ? '#9ca3af'
                        : 'linear-gradient(135deg, #ef4444, #dc2626)',
                      color: 'white',
                      fontSize: '16px',
                      fontWeight: '700',
                      cursor: logFileLoading || !requestId.trim()
                        ? 'not-allowed'
                        : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                      boxShadow: logFileLoading || !requestId.trim()
                        ? 'none'
                        : '0 8px 20px rgba(239, 68, 68, 0.3)',
                      minWidth: '180px',
                      justifyContent: 'center'
                    }}
                    onMouseEnter={(e) => {
                      if (!logFileLoading && requestId.trim()) {
                        e.target.style.transform = 'translateY(-2px) scale(1.02)';
                        e.target.style.boxShadow = '0 12px 25px rgba(239, 68, 68, 0.4)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!logFileLoading && requestId.trim()) {
                        e.target.style.transform = 'translateY(0) scale(1)';
                        e.target.style.boxShadow = '0 8px 20px rgba(239, 68, 68, 0.3)';
                      }
                    }}
                  >
                    {logFileLoading && (
                      <div style={{
                        width: '18px',
                        height: '18px',
                        border: '2px solid #ffffff40',
                        borderTop: '2px solid #ffffff',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite'
                      }} />
                    )}
                    {logFileLoading ? 'Processing...' : 'Fetch Log File'}
                  </button>

                  {/* Clean Progress Text Below Button */}
                  {logFileLoading && logFileProgress && (
                    <div style={{
                      textAlign: 'center',
                      color: '#6b7280',
                      fontSize: '14px',
                      fontWeight: '500',
                      animation: 'fadeIn 0.3s ease-in'
                    }}>
                      {logFileProgress}
                    </div>
                  )}
                </div>
              </div>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* Output File Modal */}
      {showOutputFileModal && (
        <ModalOverlay onClick={() => {
          setShowOutputFileModal(false);
          setOutputRequestId('');
          setOutputFileLoading(false);
          setOutputFileProgress('');
        }}>
          <ModalContent onClick={(e) => e.stopPropagation()} style={{
            maxWidth: '550px',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(20px)',
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.8))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            <ModalHeader style={{
              padding: '24px 32px',
              borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
              background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
              borderRadius: '20px 20px 0 0',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(139, 92, 246, 0.25)'
                }}>
                  <Upload size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Fetch Output File
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    {Array.from(connectedDatabases).length > 0 &&
                      `From: ${databases.find(db => db.id === Array.from(connectedDatabases)[0])?.db_name || 'Connected Database'}`
                    }
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowOutputFileModal(false);
                  setOutputRequestId('');
                  setOutputFileLoading(false);
                  setOutputFileProgress('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '8px',
                  cursor: 'pointer',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6b7280',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = '#f3f4f6';
                  e.target.style.color = '#111827';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'none';
                  e.target.style.color = '#6b7280';
                }}
              >
                <X size={20} />
              </button>
            </ModalHeader>

            <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ marginBottom: '32px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '16px',
                    fontWeight: '700',
                    color: '#111827',
                    marginBottom: '12px',
                    letterSpacing: '-0.01em'
                  }}>
                    Request ID
                  </label>
                  <input
                    type="text"
                    value={outputRequestId}
                    onChange={(e) => setOutputRequestId(e.target.value)}
                    placeholder="Enter Request ID (e.g., 426066909)"
                    style={{
                      width: '100%',
                      padding: '16px 20px',
                      fontSize: '16px',
                      border: '1px solid rgba(226, 232, 240, 0.6)',
                      borderRadius: '12px',
                      outline: 'none',
                      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                      background: 'rgba(248, 250, 252, 0.5)',
                      color: '#111827',
                      fontWeight: '500',
                      backdropFilter: 'blur(10px)'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#8b5cf6';
                      e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)';
                      e.target.style.background = 'rgba(255, 255, 255, 0.8)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'rgba(226, 232, 240, 0.6)';
                      e.target.style.boxShadow = 'none';
                      e.target.style.background = 'rgba(248, 250, 252, 0.5)';
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                  <button
                    onClick={fetchOutputFile}
                    disabled={outputFileLoading || !outputRequestId.trim()}
                    style={{
                      padding: '16px 32px',
                      border: 'none',
                      borderRadius: '12px',
                      background: outputFileLoading || !outputRequestId.trim()
                        ? '#9ca3af'
                        : 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                      color: 'white',
                      fontSize: '16px',
                      fontWeight: '700',
                      cursor: outputFileLoading || !outputRequestId.trim()
                        ? 'not-allowed'
                        : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                      boxShadow: outputFileLoading || !outputRequestId.trim()
                        ? 'none'
                        : '0 8px 20px rgba(139, 92, 246, 0.3)',
                      minWidth: '180px',
                      justifyContent: 'center'
                    }}
                    onMouseEnter={(e) => {
                      if (!outputFileLoading && outputRequestId.trim()) {
                        e.target.style.transform = 'translateY(-2px) scale(1.02)';
                        e.target.style.boxShadow = '0 12px 25px rgba(139, 92, 246, 0.4)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!outputFileLoading && outputRequestId.trim()) {
                        e.target.style.transform = 'translateY(0) scale(1)';
                        e.target.style.boxShadow = '0 8px 20px rgba(139, 92, 246, 0.3)';
                      }
                    }}
                  >
                    {outputFileLoading && (
                      <div style={{
                        width: '18px',
                        height: '18px',
                        border: '2px solid #ffffff40',
                        borderTop: '2px solid #ffffff',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite'
                      }} />
                    )}
                    {outputFileLoading ? 'Processing...' : 'Fetch Output File'}
                  </button>

                  {/* Clean Progress Text Below Button */}
                  {outputFileLoading && outputFileProgress && (
                    <div style={{
                      textAlign: 'center',
                      color: '#6b7280',
                      fontSize: '14px',
                      fontWeight: '500',
                      animation: 'fadeIn 0.3s ease-in'
                    }}>
                      {outputFileProgress}
                    </div>
                  )}
                </div>
              </div>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* LDT Files Modal */}
      {showLdtModal && (
        <ModalOverlay>
          <ModalContent style={{ maxWidth: '400px' }}>
            <ModalHeader style={{
              padding: '24px 32px',
              borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
              background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
              borderRadius: '20px 20px 0 0',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(16, 185, 129, 0.25)'
                }}>
                  <Archive size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    LDT Files
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    {getActiveDatabase() &&
                      `From: ${getActiveDatabase()?.db_name || 'Connected Database'}`
                    }
                  </p>
                </div>
              </div>
              <CloseButton onClick={() => setShowLdtModal(false)}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>
            <ModalBody>
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                alignItems: 'center',
                padding: '20px 0'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '18px',
                    fontWeight: '600',
                    margin: '0 0 8px 0'
                  }}>
                    FNDLOAD LDT Files
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '14px',
                    margin: 0,
                    lineHeight: '1.5'
                  }}>
                    Generate and download Oracle EBS LDT files using FNDLOAD commands
                  </p>
                </div>

                <button
                  onClick={() => {
                    setShowLdtModal(false);
                    setShowLdtFormModal(true);
                    fetchFndloadTypes();
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '12px 24px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                    width: '100%'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.35)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)';
                  }}
                >
                  <Download size={16} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                  Generate LDT File
                </button>
              </div>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* LDT Form Modal */}
      {showLdtFormModal && (
        <ModalOverlay>
          <ModalContent style={{ maxWidth: '600px', maxHeight: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <ModalHeader style={{
              padding: '24px 32px',
              borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
              background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
              borderRadius: '20px 20px 0 0',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(16, 185, 129, 0.25)'
                }}>
                  <Archive size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Generate LDT File
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    FNDLOAD Data Transfer Configuration
                  </p>
                </div>
              </div>
              <CloseButton onClick={() => {
                setShowLdtFormModal(false);
                setSelectedFndloadType('');
                setLdtInputs({});
                setLdtProgress('');
                setLdtError(null);
              }}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>

            {/* Error Display - Fixed below header */}
            {ldtError && (
              <div style={{
                padding: '12px 16px',
                margin: '16px 24px 0 24px',
                background: 'linear-gradient(135deg, #fef2f2, #fee2e2)',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                color: '#dc2626',
                fontSize: '14px',
                fontWeight: '500',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexShrink: 0
              }}>
                <span style={{ fontSize: '16px' }}>⚠️</span>
                {ldtError}
              </div>
            )}

            <ModalBody style={{ overflow: 'auto', flex: 1 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* FNDLOAD Type Selection */}
                <div>
                  <label style={{
                    display: 'block',
                    color: '#374151',
                    fontSize: '14px',
                    fontWeight: '500',
                    marginBottom: '8px'
                  }}>
                    Select FNDLOAD Type
                  </label>
                  <select
                    value={selectedFndloadType}
                    onChange={(e) => {
                      setSelectedFndloadType(e.target.value);
                      setLdtInputs({});
                    }}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px',
                      backgroundColor: 'white',
                      color: '#374151'
                    }}
                  >
                    <option value="">Choose FNDLOAD type...</option>
                    {fndloadTypes.map((type, index) => (
                      <option key={index} value={type.type}>
                        {type.type}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dynamic Input Fields */}
                {selectedFndloadType && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h4 style={{
                      color: '#374151',
                      fontSize: '16px',
                      fontWeight: '600',
                      margin: '0 0 8px 0'
                    }}>
                      Required Parameters
                    </h4>

                    {getRequiredInputsForType(selectedFndloadType).map((input) => (
                      <div key={input}>
                        <label style={{
                          display: 'block',
                          color: '#374151',
                          fontSize: '14px',
                          fontWeight: '500',
                          marginBottom: '6px'
                        }}>
                          {input.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </label>
                        <input
                          type="text"
                          value={ldtInputs[input] || ''}
                          onChange={(e) => setLdtInputs(prev => ({
                            ...prev,
                            [input]: e.target.value
                          }))}
                          placeholder={`Enter ${input.replace(/_/g, ' ').toLowerCase()}`}
                          style={{
                            width: '100%',
                            padding: '12px',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            backgroundColor: 'white',
                            color: '#374151'
                          }}
                        />
                      </div>
                    ))}

                    {/* LDT File Name */}
                    <div>
                      <label style={{
                        display: 'block',
                        color: '#374151',
                        fontSize: '14px',
                        fontWeight: '500',
                        marginBottom: '6px'
                      }}>
                        LDT File Name (without extension)
                      </label>
                      <input
                        type="text"
                        value={ldtInputs.ldt_file || ''}
                        onChange={(e) => setLdtInputs(prev => ({
                          ...prev,
                          ldt_file: e.target.value
                        }))}
                        placeholder="Enter file name"
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '14px',
                          backgroundColor: 'white',
                          color: '#374151'
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div style={{
                  display: 'flex',
                  gap: '12px',
                  marginTop: '20px'
                }}>
                  <button
                    onClick={() => {
                      setShowLdtFormModal(false);
                      setSelectedFndloadType('');
                      setLdtInputs({});
                      setLdtProgress('');
                      setLdtError(null);
                    }}
                    style={{
                      flex: 1,
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '500',
                      backgroundColor: 'white',
                      color: '#374151',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={executeFndloadCommand}
                    disabled={!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading}
                    style={{
                      flex: 1,
                      padding: '12px',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '600',
                      backgroundColor: (!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading) ? '#d1d5db' : '#10b981',
                      color: 'white',
                      cursor: (!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading) ? 'not-allowed' : 'pointer',
                      opacity: (!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading) ? 0.6 : 1
                    }}
                  >
                    {ldtLoading ? 'Generating...' : 'Generate LDT File'}
                  </button>
                </div>

                {/* Progress Display */}
                {ldtLoading && ldtProgress && (
                  <div style={{
                    textAlign: 'center',
                    color: '#6b7280',
                    fontSize: '14px',
                    fontWeight: '500',
                    animation: 'fadeIn 0.3s ease-in'
                  }}>
                    {ldtProgress}
                  </div>
                )}
              </div>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* Package Modal */}
      {showPackageModal && (
        <PackageCard
          onClose={() => setShowPackageModal(false)}
          databaseId={getActiveDatabase()?.id}
          databaseName={getActiveDatabase()?.db_name}
        />
      )}

      {/* Views Modal */}
      {showViewsModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(4px)'
        }} onClick={() => setShowViewsModal(false)}>
          <div style={{
            background: 'white',
            borderRadius: '16px',
            width: '90%',
            maxWidth: '1000px',
            maxHeight: '90vh',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
          }} onClick={e => e.stopPropagation()}>
            <ViewsCard
              onClose={() => setShowViewsModal(false)}
              databaseId={getActiveDatabase()?.id}
              databaseName={getActiveDatabase()?.db_name}
            />
          </div>
        </div>
      )}

      {/* Module File Export Modal */}
      {showModuleExportModal && (
        <ModuleFileExport
          onClose={() => setShowModuleExportModal(false)}
          databaseId={getActiveDatabase()?.id}
          databaseName={getActiveDatabase()?.db_name}
        />
      )}

      {/* Bounce Requests Modal */}
      {showBounceRequestsModal && (
        <BounceRequestsModal
          onClose={() => setShowBounceRequestsModal(false)}
          connectedDatabases={connectedDatabases}
          databases={databases}
        />
      )}
    </DashboardContainer>
  );
};

export default UserDashboard;