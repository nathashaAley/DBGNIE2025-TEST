import React, { useState, useEffect, useRef, useCallback } from 'react';
import styled from 'styled-components';
import { Shield, Clock, CheckCircle, XCircle, RotateCw, Plus, AlertTriangle, User, Calendar, Search, X } from 'lucide-react';

const ResponsibilitiesContainer = styled.div`
  background: white;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  height: 340px;
  display: flex;
  flex-direction: column;
`;

const Header = styled.div`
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
      background: linear-gradient(135deg, #8b5cf6, #7c3aed);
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
      }
    }
  }

  .right {
    display: flex;
    align-items: center;
    gap: 6px;
  }
`;

const StatusBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 600;
  
  &.active {
    background: linear-gradient(135deg, #d1fae5, #a7f3d0);
    color: #065f46;
    border: 1px solid #10b981;
  }
  
  &.expired {
    background: linear-gradient(135deg, #fecaca, #fca5a5);
    color: #991b1b;
    border: 1px solid #ef4444;
  }
`;

const RefreshButton = styled.button`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
  padding: 5px;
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
    width: 20px;
    height: 20px;
    color: #64748b;
    ${props => props.loading && 'animation: spin 1s linear infinite;'}
  }
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

const ContentArea = styled.div`
  flex: 1;
  overflow-y: auto;
  margin: 8px 0;
  
  &::-webkit-scrollbar {
    width: 4px;
  }
  
  &::-webkit-scrollbar-track {
    background: #f1f5f9;
    border-radius: 2px;
  }
  
  &::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 2px;
  }
`;

const ResponsibilityItem = styled.div`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 8px;
  transition: all 0.2s ease;
  
  &:hover {
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
    border-color: #cbd5e1;
  }
  
  .resp-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 8px;
    
    .resp-info {
      flex: 1;
      min-width: 0;
      
      .resp-name {
        color: #1f2937;
        font-size: 12px;
        font-weight: 600;
        margin: 0 0 4px 0;
        word-break: break-word;
      }
      
      .app-name {
        color: #6b7280;
        font-size: 10px;
        background: #e5e7eb;
        padding: 2px 6px;
        border-radius: 4px;
        display: inline-block;
        margin-bottom: 4px;
      }
    }
    
    .status-indicator {
      flex-shrink: 0;
      margin-left: 8px;
    }
  }
  
  .resp-details {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 8px;
    
    .detail-item {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 10px;
      color: #6b7280;
      
      .label {
        font-weight: 500;
      }
      
      .value {
        color: #374151;
        font-family: monospace;
      }
    }
  }
  
  .resp-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 8px;
  }
`;

const RequestButton = styled.button`
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: white;
  border: none;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: all 0.2s ease;
  
  &:hover:not(:disabled) {
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    transform: translateY(-1px);
  }
  
  &:disabled {
    background: #94a3b8;
    cursor: not-allowed;
    transform: none;
  }
`;

const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #6b7280;
  text-align: center;
  
  .icon {
    margin-bottom: 12px;
    opacity: 0.5;
  }
  
  .title {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 4px;
    color: #374151;
  }
  
  .subtitle {
    font-size: 12px;
    max-width: 200px;
  }
`;

const LoadingState = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #6b7280;
  font-size: 12px;
  
  .spinner {
    width: 20px;
    height: 20px;
    margin-right: 8px;
    animation: spin 1s linear infinite;
  }
`;

const Summary = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #f1f5f9;
  border-radius: 6px;
  margin-bottom: 8px;
  flex-shrink: 0;
  
  .summary-item {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    
    .count {
      font-weight: 600;
      color: #374151;
    }
    
    .label {
      color: #6b7280;
    }
  }
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin: 8px 0;
  background: linear-gradient(135deg, #f8fafc, #f1f5f9);
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  
  span {
    flex: 1;
  }
`;

const AddButton = styled.button`
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: white;
  border: none;
  border-radius: 7px;
  padding: 5px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;

  &:hover {
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    transform: translateY(-1px);
  }

  svg {
    width: 20px;
    height: 20px;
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
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 12px;
  width: 90%;
  max-width: 800px;
  height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid #e5e7eb;
  
  .left {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
    
    .icon {
      width: 32px;
      height: 32px;
      background: linear-gradient(135deg, #8b5cf6, #7c3aed);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }
    
    .title {
      h2 {
        color: #111827;
        font-size: 18px;
        font-weight: 600;
        margin: 0 0 4px 0;
      }
      
      .subtitle {
        color: #6b7280;
        font-size: 14px;
        margin: 0;
      }
    }
  }
  
  .close-btn {
    background: #f3f4f6;
    border: none;
    border-radius: 6px;
    padding: 8px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
    
    &:hover {
      background: #e5e7eb;
    }
    
    svg {
      width: 20px;
      height: 20px;
      color: #6b7280;
    }
  }
`;

const SearchContainer = styled.div`
  padding: 20px 20px 0 20px;
  
  .search-box {
    position: relative;
    
    .search-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: #6b7280;
    }
    
    input {
      width: 100%;
      padding: 12px 12px 12px 40px;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      font-size: 14px;
      
      &:focus {
        outline: none;
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
      }
      
      &::placeholder {
        color: #9ca3af;
      }
    }
  }
`;

const AllRespList = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  
  &::-webkit-scrollbar {
    width: 8px;
  }
  
  &::-webkit-scrollbar-track {
    background: #f1f5f9;
    border-radius: 4px;
  }
  
  &::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 4px;
  }
`;

const AllRespItem = styled.div`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;
  transition: all 0.2s ease;
  
  &:hover {
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
    border-color: #cbd5e1;
  }
  
  .resp-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 12px;
    
    .resp-info {
      flex: 1;
      
      .resp-name {
        color: #1f2937;
        font-size: 14px;
        font-weight: 600;
        margin: 0 0 6px 0;
        word-break: break-word;
      }
      
      .resp-key {
        color: #6b7280;
        font-size: 12px;
        font-family: monospace;
        background: #e5e7eb;
        padding: 2px 6px;
        border-radius: 4px;
        display: inline-block;
        margin-bottom: 6px;
      }
      
      .app-name {
        color: #8b5cf6;
        font-size: 12px;
        font-weight: 500;
      }
    }
    
    .resp-actions {
      display: flex;
      gap: 8px;
    }
  }
  
  .resp-dates {
    display: flex;
    gap: 16px;
    margin-top: 8px;
    
    .date-item {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      color: #6b7280;
      
      .label {
        font-weight: 500;
      }
      
      .value {
        color: #374151;
        font-family: monospace;
      }
    }
  }
`;

const RequestAllButton = styled.button`
  background: linear-gradient(135deg, #10b981, #059669);
  color: white;
  border: none;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: all 0.2s ease;
  
  &:hover:not(:disabled) {
    background: linear-gradient(135deg, #059669, #047857);
    transform: translateY(-1px);
  }
  
  &:disabled {
    background: #94a3b8;
    cursor: not-allowed;
    transform: none;
  }
`;

const LoadingIndicator = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  color: #6b7280;
  
  .spinner {
    width: 24px;
    height: 24px;
    margin-right: 12px;
    animation: spin 1s linear infinite;
  }
`;

const EBSResponsibilities = ({ user, connectedDatabase, databases }) => {
  const [responsibilities, setResponsibilities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [requesting, setRequesting] = useState(new Set());
  const [showAllRespModal, setShowAllRespModal] = useState(false);
  const [allResponsibilities, setAllResponsibilities] = useState([]);
  const [loadingAllResp, setLoadingAllResp] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Date selection modal state
  const [showDateModal, setShowDateModal] = useState(false);
  const [selectedResponsibility, setSelectedResponsibility] = useState(null);
  const [accessFromDate, setAccessFromDate] = useState('');
  const [accessToDate, setAccessToDate] = useState('');
  const [dateError, setDateError] = useState('');
  const apiRef = useRef(null);

  // Get connected database info
  const connectedDbInfo = databases.find(db => connectedDatabase && connectedDatabase.has(db.id));

  // Fetch user responsibilities from connected database
  const fetchResponsibilities = useCallback(async () => {
    if (!user?.email || !connectedDbInfo) {
      setResponsibilities([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      if (!apiRef.current) {
        const { apiLongRunning } = await import('../../services/api.js');
        apiRef.current = apiLongRunning;
      }

      // Fetch from the connected database instance
      const response = await apiRef.current.get(`/api/auth/ebs/responsibilities/${connectedDbInfo.id}`, {
        params: { 
          email: user.email,
          database_id: connectedDbInfo.id
        }
      });

      if (response.data.success) {
        setResponsibilities(response.data.responsibilities || []);
        console.log('✅ EBS responsibilities loaded from database:', connectedDbInfo.db_name);
      } else {
        throw new Error(response.data.error || 'Failed to fetch responsibilities');
      }
      
    } catch (err) {
      console.error('Error fetching EBS responsibilities:', err);
      setError(`Failed to load responsibilities from ${connectedDbInfo?.db_name || 'database'}`);
      setResponsibilities([]);
    } finally {
      setLoading(false);
    }
  }, [user?.email, connectedDbInfo]);

  // Request expired responsibility
  const requestResponsibility = useCallback(async (responsibility, fromDate = null, toDate = null) => {
    if (!connectedDbInfo) {
      console.error('No database connected');
      return;
    }

    try {
      setRequesting(prev => new Set([...prev, responsibility.id]));

      if (!apiRef.current) {
        const { apiLongRunning } = await import('../../services/api.js');
        apiRef.current = apiLongRunning;
      }

      const requestData = {
        database_id: connectedDbInfo.id,
        database_name: connectedDbInfo.db_name,
        responsibility_id: responsibility.id,
        responsibility_name: responsibility.responsibility_name,
        responsibility_key: responsibility.responsibility_key,
        application_name: responsibility.application_name,
        application_short_name: responsibility.application_short_name,  // Added for EBS API
        user_email: user.email,
        user_name: `${user.first_name} ${user.last_name}`,
        justification: 'Requesting re-activation of expired EBS responsibility',
        request_type: 'responsibility_access'
      };

      // Add date fields if provided
      if (fromDate) requestData.access_from_date = fromDate;
      if (toDate) requestData.access_to_date = toDate;

      const response = await apiRef.current.post('/api/auth/ebs/responsibilities/request/', requestData);

      if (response.data.success) {
        console.log('✅ Responsibility request sent to DBA dashboard');
        // Show success message to user
        alert(`✅ Request sent successfully!\n\nYour responsibility access request for "${responsibility.responsibility_name}" has been sent to the DBA team.\n\nRequest ID: ${response.data.request_id}\n\nYou will be notified once the DBA reviews your request.`);
      } else {
        throw new Error(response.data.error || 'Failed to send request');
      }
      
    } catch (err) {
      console.error('Error requesting responsibility:', err);
      console.log(`⚠️ Failed to send request for ${responsibility.responsibility_name}`);
      // Show error message to user
      alert(`❌ Request failed\n\nFailed to send responsibility access request for "${responsibility.responsibility_name}".\n\nError: ${err.message || 'Unknown error occurred'}\n\nPlease try again or contact your system administrator.`);
    } finally {
      setRequesting(prev => {
        const newSet = new Set(prev);
        newSet.delete(responsibility.id);
        return newSet;
      });
    }
  }, [user, connectedDbInfo]);

  // Handle date modal submission
  const handleDateModalSubmit = async () => {
    setDateError('');
    
    // Validate dates
    if (accessFromDate && accessToDate && accessFromDate > accessToDate) {
      setDateError('From date cannot be later than To date');
      return;
    }
    
    // Close modal and submit request
    setShowDateModal(false);
    
    // Set default dates if not provided
    const today = new Date().toISOString().split('T')[0];
    const fromDate = accessFromDate || today;
    const toDate = accessToDate || null; // Optional end date
    
    await requestResponsibility(selectedResponsibility, fromDate, toDate);
    
    // Reset modal state
    setSelectedResponsibility(null);
    setAccessFromDate('');
    setAccessToDate('');
  };

  // Get minimum date (today)
  const getMinDate = () => {
    return new Date().toISOString().split('T')[0];
  };

  // Fetch all available EBS responsibilities
  const fetchAllResponsibilities = useCallback(async () => {
    if (!connectedDbInfo) {
      setAllResponsibilities([]);
      return;
    }

    try {
      setLoadingAllResp(true);

      if (!apiRef.current) {
        const { apiLongRunning } = await import('../../services/api.js');
        apiRef.current = apiLongRunning;
      }

      const response = await apiRef.current.get(`/api/auth/ebs/all-responsibilities/${connectedDbInfo.id}/`);

      if (response.data.success) {
        setAllResponsibilities(response.data.responsibilities || []);
        console.log('✅ All EBS responsibilities loaded:', response.data.responsibilities.length);
      } else {
        throw new Error(response.data.error || 'Failed to fetch all responsibilities');
      }
      
    } catch (err) {
      console.error('Error fetching all EBS responsibilities:', err);
      setAllResponsibilities([]);
      
      // Show more specific error message
      if (err.code === 'ECONNABORTED') {
        console.log('⚠️ Request timeout - EBS has many responsibilities, please try again');
      } else if (err.response?.data?.error) {
        console.log(`⚠️ Backend error: ${err.response.data.error}`);
      } else {
        console.log(`⚠️ Network error: ${err.message}`);
      }
    } finally {
      setLoadingAllResp(false);
    }
  }, [connectedDbInfo]);

  useEffect(() => {
    fetchResponsibilities();
  }, [fetchResponsibilities]);

  // Filter responsibilities based on search term
  const filteredAllResponsibilities = allResponsibilities.filter(resp => 
    resp.responsibility_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    resp.responsibility_key.toLowerCase().includes(searchTerm.toLowerCase()) ||
    resp.application_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  // Check if responsibility is expired
  const isExpired = (endDate) => {
    if (!endDate) return false;
    return new Date(endDate) < new Date();
  };

  // Calculate summary statistics and group responsibilities
  const activeResponsibilities = responsibilities.filter(r => r.is_active && !isExpired(r.end_date));
  const expiredResponsibilities = responsibilities.filter(r => !r.is_active || isExpired(r.end_date));
  
  // Sort responsibilities: Active first (by name), then Expired (by name)
  const sortedResponsibilities = [
    ...activeResponsibilities.sort((a, b) => a.responsibility_name.localeCompare(b.responsibility_name)),
    ...expiredResponsibilities.sort((a, b) => a.responsibility_name.localeCompare(b.responsibility_name))
  ];
  
  const activeCount = activeResponsibilities.length;
  const expiredCount = expiredResponsibilities.length;

  return (
    <ResponsibilitiesContainer>
      <Header>
        <div className="left">
          <div className="icon">
            <Shield size={22} />
          </div>
          <div className="title">
            <h3>EBS Responsibilities</h3>
            <p className="subtitle">
              {connectedDbInfo ? `${connectedDbInfo.db_name} - ${user?.email}` : 'Connect to database to view responsibilities'}
            </p>
          </div>
        </div>
        
        <div className="right">
          <RefreshButton
            onClick={fetchResponsibilities}
            disabled={loading}
            loading={loading}
            title="Reload responsibilities"
          >
            <RotateCw size={20} />
          </RefreshButton>

          <AddButton
            onClick={() => {
              // Show modal immediately for instant user feedback
              setShowAllRespModal(true);
              // Always fetch fresh data with loading state
              fetchAllResponsibilities();
            }}
            title="Browse All Responsibilities"
          >
            <Plus size={20} />
          </AddButton>
        </div>
      </Header>

      {error && (
        <div style={{
          background: '#fef3c7',
          border: '1px solid #f59e0b',
          borderRadius: '6px',
          padding: '8px',
          marginBottom: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          color: '#92400e',
          fontSize: '11px'
        }}>
          <AlertTriangle size={12} />
          {error} - Using sample data
        </div>
      )}

      {!connectedDbInfo ? (
        <EmptyState>
          <Shield className="icon" size={32} />
          <div className="title">No Database Connected</div>
          <div className="subtitle">
            Connect to an EBS database to view your responsibilities and access permissions.
          </div>
        </EmptyState>
      ) : loading ? (
        <LoadingState>
          <RotateCw className="spinner" size={20} />
          Loading responsibilities from {connectedDbInfo.db_name}...
        </LoadingState>
      ) : responsibilities.length === 0 ? (
        <EmptyState>
          <Shield className="icon" size={32} />
          <div className="title">No Responsibilities Found</div>
          <div className="subtitle">
            No EBS responsibilities found for {user?.email} in {connectedDbInfo.db_name}.
          </div>
        </EmptyState>
      ) : (
        <>
          <Summary>
            <div className="summary-item">
              <User size={12} />
              <span className="count">{responsibilities.length}</span>
              <span className="label">Total</span>
            </div>
            <div className="summary-item">
              <CheckCircle size={12} />
              <span className="count">{activeCount}</span>
              <span className="label">Active</span>
            </div>
            <div className="summary-item">
              <Clock size={12} />
              <span className="count">{expiredCount}</span>
              <span className="label">Expired</span>
            </div>
          </Summary>

          <ContentArea>
            {/* Active Responsibilities Section */}
            {activeCount > 0 && (
              <>
                <SectionHeader>
                  <CheckCircle size={14} style={{ color: '#10b981' }} />
                  <span>Active Responsibilities ({activeCount})</span>
                </SectionHeader>
                {activeResponsibilities.map((resp, index) => {
                  const isRequesting = requesting.has(resp.id);
                  
                  return (
                    <ResponsibilityItem key={`active-${resp.id}-${resp.responsibility_key}-${index}`}>
                      <div className="resp-header">
                        <div className="resp-info">
                          <h4 className="resp-name">{resp.responsibility_name}</h4>
                          <div className="app-name">{resp.application_name}</div>
                        </div>
                        <div className="status-indicator">
                          <StatusBadge className="active">
                            <CheckCircle size={8} />
                            Active
                          </StatusBadge>
                        </div>
                      </div>
                      
                      <div className="resp-details">
                        <div className="detail-item">
                          <Calendar size={10} />
                          <span className="label">Start:</span>
                          <span className="value">{formatDate(resp.start_date)}</span>
                        </div>
                        <div className="detail-item">
                          <Calendar size={10} />
                          <span className="label">End:</span>
                          <span className="value">{formatDate(resp.end_date)}</span>
                        </div>
                      </div>
                    </ResponsibilityItem>
                  );
                })}
              </>
            )}

            {/* Expired Responsibilities Section */}
            {expiredCount > 0 && (
              <>
                <SectionHeader style={{ marginTop: activeCount > 0 ? '16px' : '0' }}>
                  <XCircle size={14} style={{ color: '#ef4444' }} />
                  <span>Expired Responsibilities ({expiredCount})</span>
                </SectionHeader>
                {expiredResponsibilities.map((resp, index) => {
                  const isRequesting = requesting.has(resp.id);
                  
                  return (
                    <ResponsibilityItem key={`expired-${resp.id}-${resp.responsibility_key}-${index}`}>
                      <div className="resp-header">
                        <div className="resp-info">
                          <h4 className="resp-name">{resp.responsibility_name}</h4>
                          <div className="app-name">{resp.application_name}</div>
                        </div>
                        <div className="status-indicator">
                          <StatusBadge className="expired">
                            <XCircle size={8} />
                            Expired
                          </StatusBadge>
                        </div>
                      </div>
                      
                      <div className="resp-details">
                        <div className="detail-item">
                          <Calendar size={10} />
                          <span className="label">Start:</span>
                          <span className="value">{formatDate(resp.start_date)}</span>
                        </div>
                        <div className="detail-item">
                          <Calendar size={10} />
                          <span className="label">End:</span>
                          <span className="value">{formatDate(resp.end_date)}</span>
                        </div>
                      </div>
                      
                      <div className="resp-actions">
                        <RequestButton
                          onClick={() => {
                            setSelectedResponsibility(resp);
                            setShowDateModal(true);
                            setAccessFromDate('');
                            setAccessToDate('');
                            setDateError('');
                          }}
                          disabled={isRequesting}
                        >
                          {isRequesting ? (
                            <>
                              <RotateCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              Requesting...
                            </>
                          ) : (
                            <>
                              <Plus size={10} />
                              Request Access
                            </>
                          )}
                        </RequestButton>
                      </div>
                    </ResponsibilityItem>
                  );
                })}
              </>
            )}
          </ContentArea>
        </>
      )}

      {/* All Responsibilities Modal */}
      {showAllRespModal && (
        <ModalOverlay onClick={() => setShowAllRespModal(false)}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <div className="left">
                <div className="icon">
                  <Shield size={18} />
                </div>
                <div className="title">
                  <h2>All EBS Responsibilities</h2>
                  <p className="subtitle">
                    Browse and search from {allResponsibilities.length} available responsibilities
                  </p>
                </div>
              </div>
              <button 
                className="close-btn"
                onClick={() => setShowAllRespModal(false)}
              >
                <X />
              </button>
            </ModalHeader>

            <SearchContainer>
              <div className="search-box">
                <Search className="search-icon" size={16} />
                <input
                  type="text"
                  placeholder="Search responsibilities by name, key, or application..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </SearchContainer>

            <AllRespList>
              {loadingAllResp ? (
                <LoadingIndicator>
                  <RotateCw className="spinner" size={24} />
                  Loading all responsibilities...
                </LoadingIndicator>
              ) : filteredAllResponsibilities.length === 0 ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '40px',
                  color: '#6b7280',
                  textAlign: 'center'
                }}>
                  <Shield size={32} style={{ marginBottom: '12px', opacity: 0.5 }} />
                  <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '4px', color: '#374151' }}>
                    {searchTerm ? 'No matching responsibilities' : 'No responsibilities available'}
                  </div>
                  <div style={{ fontSize: '12px' }}>
                    {searchTerm ? 'Try adjusting your search terms' : 'Check your database connection'}
                  </div>
                </div>
              ) : (
                filteredAllResponsibilities.map((resp, index) => (
                  <AllRespItem key={`${resp.responsibility_id}-${resp.responsibility_key}-${index}`}>
                    <div className="resp-header">
                      <div className="resp-info">
                        <h4 className="resp-name">{resp.responsibility_name}</h4>
                        <div className="resp-key">{resp.responsibility_key}</div>
                        <div className="app-name">{resp.application_name}</div>
                      </div>
                      <div className="resp-actions">
                        <RequestAllButton
                          onClick={() => {
                            // Close all responsibilities modal first
                            setShowAllRespModal(false);
                            // Open date selection modal for this responsibility
                            setSelectedResponsibility(resp);
                            setShowDateModal(true);
                            setAccessFromDate('');
                            setAccessToDate('');
                            setDateError('');
                          }}
                        >
                          <Plus size={12} />
                          Request
                        </RequestAllButton>
                      </div>
                    </div>
                    
                    <div className="resp-dates">
                      <div className="date-item">
                        <Calendar size={12} />
                        <span className="label">Start:</span>
                        <span className="value">{formatDate(resp.start_date)}</span>
                      </div>
                      <div className="date-item">
                        <Calendar size={12} />
                        <span className="label">End:</span>
                        <span className="value">{formatDate(resp.end_date)}</span>
                      </div>
                    </div>
                  </AllRespItem>
                ))
              )}
            </AllRespList>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* Compact Date Selection Popup */}
      {showDateModal && (
        <ModalOverlay onClick={(e) => e.target === e.currentTarget && setShowDateModal(false)}>
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '20px',
            maxWidth: '320px',
            width: '90%',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
            border: '1px solid #e5e7eb'
          }}>
            {/* Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '16px'
            }}>
              <h3 style={{
                fontSize: '16px',
                fontWeight: '600',
                color: '#111827',
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <Calendar size={16} />
                Access Period
              </h3>
              <button
                onClick={() => {
                  setShowDateModal(false);
                  setSelectedResponsibility(null);
                  setAccessFromDate('');
                  setAccessToDate('');
                  setDateError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '4px',
                  color: '#6b7280'
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Error */}
            {dateError && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                padding: '8px',
                borderRadius: '6px',
                marginBottom: '12px',
                fontSize: '12px'
              }}>
                {dateError}
              </div>
            )}

            {/* Date Inputs - Compact Grid */}
            <div style={{
              display: 'grid',
              gap: '12px',
              marginBottom: '16px'
            }}>
              <div>
                <label style={{
                  fontSize: '12px',
                  fontWeight: '500',
                  color: '#6b7280',
                  display: 'block',
                  marginBottom: '4px'
                }}>
                  From Date *
                </label>
                <input
                  type="date"
                  value={accessFromDate}
                  onChange={(e) => setAccessFromDate(e.target.value)}
                  min={getMinDate()}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontFamily: 'inherit'
                  }}
                />
              </div>
              
              <div>
                <label style={{
                  fontSize: '12px',
                  fontWeight: '500',
                  color: '#6b7280',
                  display: 'block',
                  marginBottom: '4px'
                }}>
                  To Date (Optional)
                </label>
                <input
                  type="date"
                  value={accessToDate}
                  onChange={(e) => setAccessToDate(e.target.value)}
                  min={accessFromDate || getMinDate()}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontFamily: 'inherit'
                  }}
                />
              </div>
            </div>

            {/* Helper Text */}
            <p style={{
              fontSize: '11px',
              color: '#9ca3af',
              margin: '0 0 16px 0',
              lineHeight: '1.4'
            }}>
              Leave "To Date" empty for permanent access
            </p>

            {/* Actions */}
            <div style={{
              display: 'flex',
              gap: '8px',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => {
                  setShowDateModal(false);
                  setSelectedResponsibility(null);
                  setAccessFromDate('');
                  setAccessToDate('');
                  setDateError('');
                }}
                style={{
                  padding: '6px 12px',
                  background: 'transparent',
                  color: '#6b7280',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              
              <button
                onClick={handleDateModalSubmit}
                disabled={!accessFromDate}
                style={{
                  padding: '6px 12px',
                  background: !accessFromDate ? '#d1d5db' : '#3b82f6',
                  color: !accessFromDate ? '#9ca3af' : 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '500',
                  cursor: !accessFromDate ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Calendar size={12} />
                Request
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </ResponsibilitiesContainer>
  );
};

export default EBSResponsibilities;