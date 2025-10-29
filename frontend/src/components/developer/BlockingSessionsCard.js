import React, { useState, useEffect, useRef, useCallback } from 'react';
import styled from 'styled-components';
import { AlertTriangle, Clock, User, Server, Eye, X, Shield, AlertOctagon, RotateCw } from 'lucide-react';

const BlockingSessionsContainer = styled.div`
  background: white;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  height: 340px;
  display: flex;
  flex-direction: column;
`;

const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  
  .left {
    display: flex;
    align-items: center;
    gap: 8px;
    
    .icon {
      width: 32px;
      height: 32px;
      background: ${props => props.hasBlocking ? 'linear-gradient(135deg, #fef3c7, #fde68a)' : 'linear-gradient(135deg, #d1fae5, #a7f3d0)'};
      border: 1px solid ${props => props.hasBlocking ? '#f59e0b' : '#10b981'};
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: ${props => props.hasBlocking ? '#92400e' : '#065f46'};
    }
    
    .title {
      h3 {
        color: #111827;
        font-size: 16px;
        font-weight: 600;
        margin: 0 0 2px 0;
      }
      
      .subtitle {
        color: #6b7280;
        font-size: 12px;
        margin: 0;
      }
    }
  }
  
  .right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const StatusBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  
  ${props => props.status === 'blocking' ? `
    background: linear-gradient(135deg, #fef2f2, #fee2e2);
    border: 1px solid #fca5a5;
    color: #dc2626;
  ` : props.status === 'blocked' ? `
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    border: 1px solid #f59e0b;
    color: #92400e;
  ` : `
    background: linear-gradient(135deg, #d1fae5, #a7f3d0);
    border: 1px solid #10b981;
    color: #065f46;
  `}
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

const SessionsList = styled.div`
  flex: 1;
  overflow-y: auto;
  margin-bottom: 12px;
  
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

const SessionItem = styled.div`
  background: ${props => props.type === 'you_are_blocking' ? '#fef2f2' : props.type === 'you_are_blocked' ? '#fef3c7' : '#f8fafc'};
  border: 1px solid ${props => props.type === 'you_are_blocking' ? '#fca5a5' : props.type === 'you_are_blocked' ? '#fbbf24' : '#e2e8f0'};
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  
  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }
  
  .session-header {
    display: flex;
    justify-content: between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 8px;
    
    .session-type {
      flex: 1;
      
      .type-label {
        font-size: 12px;
        font-weight: 600;
        color: ${props => props.type === 'you_are_blocking' ? '#dc2626' : props.type === 'you_are_blocked' ? '#f59e0b' : '#6b7280'};
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 2px;
      }
      
      .session-desc {
        font-size: 11px;
        color: #4b5563;
        line-height: 1.3;
      }
    }
    
    .view-btn {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 4px 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 2px;
      font-size: 10px;
      color: #6b7280;
      transition: all 0.2s ease;
      
      &:hover {
        background: #f1f5f9;
        border-color: #cbd5e1;
      }
    }
  }
  
  .session-details {
    font-size: 10px;
    color: #6b7280;
    
    .detail-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 2px;
    }
  }
`;

const EmptyState = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: #6b7280;
  
  .icon {
    width: 48px;
    height: 48px;
    margin-bottom: 12px;
    opacity: 0.5;
  }
  
  h4 {
    margin: 0 0 4px 0;
    font-size: 14px;
    font-weight: 600;
  }
  
  p {
    margin: 0;
    font-size: 12px;
  }
`;

const LoadingState = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6b7280;
  font-size: 12px;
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
  max-width: 700px;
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
    }
  }
  
  .session-details-section {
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
  }
`;

const BlockingSessionsCard = ({ connectedDatabase, databases, user }) => {
  const [blockingSessions, setBlockingSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [detailsModal, setDetailsModal] = useState({ visible: false });
  const apiRef = useRef(null);
  const intervalRef = useRef(null);

  // Get connected database info
  const connectedDbInfo = databases.find(db => connectedDatabase && connectedDatabase.has(db.id));

  // Fetch blocking sessions
  const fetchBlockingSessions = useCallback(async () => {
    if (!connectedDbInfo) {
      setBlockingSessions([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      if (!apiRef.current) {
        const { apiLongRunning } = await import('../../services/api.js');
        apiRef.current = apiLongRunning;
      }

      const response = await apiRef.current.get(`/api/auth/monitoring/blocking-sessions/${connectedDbInfo.id}`);
      
      if (response.data.success) {
        setBlockingSessions(response.data.blocking_sessions || []);
        setError(null);
        
        // Log debug information
        console.log('🔍 Blocking Sessions Debug Info:');
        console.log('Total blocking sessions in DB:', response.data.total_blocking_sessions);
        console.log('User-related sessions:', response.data.user_related_sessions);
        console.log('User email:', response.data.user_email);
        console.log('User role:', response.data.user_role);
        console.log('All blocking sessions (debug):', response.data.all_blocking_sessions_debug);
        console.log('Filtered user sessions:', response.data.blocking_sessions);
      } else {
        throw new Error(response.data.error || 'Failed to fetch blocking sessions');
      }
      
    } catch (err) {
      console.error('Error fetching blocking sessions:', err);
      setError(err.message || 'Failed to fetch blocking sessions');
      setBlockingSessions([]);
    } finally {
      setLoading(false);
    }
  }, [connectedDbInfo]);

  // Load blocking sessions once when database connects
  useEffect(() => {
    if (connectedDbInfo) {
      fetchBlockingSessions();
    } else {
      setBlockingSessions([]);
      // Clear any existing intervals when disconnecting
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [connectedDbInfo, fetchBlockingSessions]);

  const handleSessionClick = (session) => {
    setSelectedSession(session);
    setDetailsModal({ visible: true });
  };

  const closeDetailsModal = () => {
    setDetailsModal({ visible: false });
    setSelectedSession(null);
  };

  const getSessionTypeDisplay = (type) => {
    switch (type) {
      case 'you_are_blocking':
        return { label: 'You are blocking', icon: AlertOctagon, color: '#dc2626' };
      case 'you_are_blocked':
        return { label: 'You are blocked', icon: AlertTriangle, color: '#f59e0b' };
      case 'system_blocking':
        return { label: 'System blocking', icon: Server, color: '#6b7280' };
      case 'debug_mode':
        return { label: 'Debug mode', icon: Eye, color: '#8b5cf6' };
      default:
        return { label: 'Blocking detected', icon: Shield, color: '#6b7280' };
    }
  };

  const hasBlockingIssues = blockingSessions.length > 0;

  if (!connectedDbInfo) {
    return (
      <BlockingSessionsContainer>
        <CardHeader hasBlocking={false}>
          <div className="left">
            <div className="icon">
              <Shield size={18} />
            </div>
            <div className="title">
              <h3>Your Blocking Sessions</h3>
              <p className="subtitle">Connect to a database to monitor blocking</p>
            </div>
          </div>
        </CardHeader>
        
        <EmptyState>
          <Server className="icon" />
          <h4>No Database Connected</h4>
          <p>Connect to a database to monitor blocking sessions</p>
        </EmptyState>
      </BlockingSessionsContainer>
    );
  }

  return (
    <BlockingSessionsContainer>
      <CardHeader hasBlocking={hasBlockingIssues}>
        <div className="left">
          <div className="icon">
            {hasBlockingIssues ? <AlertTriangle size={18} /> : <Shield size={18} />}
          </div>
          <div className="title">
            <h3>Your Blocking Sessions</h3>
            <p className="subtitle">
              {loading ? 'Checking...' :
               hasBlockingIssues ? `${blockingSessions.length} session${blockingSessions.length !== 1 ? 's' : ''} affecting you` :
               'No blocking detected'}
            </p>
          </div>
        </div>
        
        <div className="right">
          <StatusBadge status={hasBlockingIssues ? (blockingSessions.some(s => s.relationship_type === 'you_are_blocking') ? 'blocking' : 'blocked') : 'clear'}>
            {hasBlockingIssues ? (
              blockingSessions.some(s => s.relationship_type === 'you_are_blocking') ? 
              <>
                <AlertOctagon size={12} />
                BLOCKING
              </> : 
              <>
                <AlertTriangle size={12} />
                BLOCKED
              </>
            ) : (
              <>
                <Shield size={12} />
                CLEAR
              </>
            )}
          </StatusBadge>
          
          <RefreshButton onClick={fetchBlockingSessions} disabled={loading} loading={loading}>
            <RotateCw size={14} />
          </RefreshButton>
        </div>
      </CardHeader>

      {loading ? (
        <LoadingState>
          Scanning for blocking sessions...
        </LoadingState>
      ) : error ? (
        <EmptyState>
          <AlertTriangle className="icon" style={{ color: '#dc2626' }} />
          <h4>Error Loading Data</h4>
          <p>{error}</p>
        </EmptyState>
      ) : blockingSessions.length === 0 ? (
        <EmptyState>
          <Shield className="icon" />
          <h4>No Blocking Sessions</h4>
          <p>All sessions are running smoothly</p>
        </EmptyState>
      ) : (
        <SessionsList>
          {blockingSessions.map((session, index) => {
            const typeInfo = getSessionTypeDisplay(session.relationship_type);
            return (
              <SessionItem 
                key={index} 
                type={session.relationship_type}
                onClick={() => handleSessionClick(session)}
              >
                <div className="session-header">
                  <div className="session-type">
                    <div className="type-label">
                      {typeInfo.label}
                    </div>
                    <div className="session-desc">
                      {session.relationship_type === 'you_are_blocking' 
                        ? `Your session (SID:${session.blocker.sid}) is blocking SID:${session.blocked.sid}`
                        : session.relationship_type === 'you_are_blocked'
                        ? `Session SID:${session.blocker.sid} is blocking your session (SID:${session.blocked.sid})`
                        : `Session SID:${session.blocker.sid} is blocking SID:${session.blocked.sid}`
                      }
                    </div>
                  </div>
                  
                  <div className="view-btn">
                    <Eye size={10} />
                    Details
                  </div>
                </div>
                
                <div className="session-details">
                  <div className="detail-row">
                    <span>Blocker:</span>
                    <span>{session.blocker.username}@{session.blocker.machine}</span>
                  </div>
                  <div className="detail-row">
                    <span>Blocked:</span>
                    <span>{session.blocked.username}@{session.blocked.machine}</span>
                  </div>
                  <div className="detail-row">
                    <span>Duration:</span>
                    <span>{Math.floor(session.blocker.last_call_et / 60)}m {session.blocker.last_call_et % 60}s</span>
                  </div>
                </div>
              </SessionItem>
            );
          })}
        </SessionsList>
      )}

      {/* Session Details Modal */}
      <DetailsModal visible={detailsModal.visible} onClick={closeDetailsModal}>
        <DetailsContent onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>
              <AlertTriangle size={20} />
              Blocking Session Details
            </h3>
            <button className="close-btn" onClick={closeDetailsModal}>
              <X size={18} />
            </button>
          </div>

          {selectedSession && (
            <>
              <div className="session-details-section">
                <h4>
                  <User size={16} />
                  Blocker Session (SID: {selectedSession.blocker.sid})
                </h4>
                <div className="details-grid">
                  <div className="detail-card">
                    <div className="card-label">Username</div>
                    <div className="card-value">{selectedSession.blocker.username}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">OS User</div>
                    <div className="card-value">{selectedSession.blocker.osuser}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Machine</div>
                    <div className="card-value">{selectedSession.blocker.machine}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Program</div>
                    <div className="card-value">{selectedSession.blocker.program}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Client Identifier</div>
                    <div className="card-value">{selectedSession.blocker.client_identifier}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Logon Time</div>
                    <div className="card-value">
                      {selectedSession.blocker.logon_time ? 
                        new Date(selectedSession.blocker.logon_time).toLocaleString() : 
                        'Unknown'
                      }
                    </div>
                  </div>
                </div>
              </div>

              <div className="session-details-section">
                <h4>
                  <AlertTriangle size={16} />
                  Blocked Session (SID: {selectedSession.blocked.sid})
                </h4>
                <div className="details-grid">
                  <div className="detail-card">
                    <div className="card-label">Username</div>
                    <div className="card-value">{selectedSession.blocked.username}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">OS User</div>
                    <div className="card-value">{selectedSession.blocked.osuser}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Machine</div>
                    <div className="card-value">{selectedSession.blocked.machine}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Program</div>
                    <div className="card-value">{selectedSession.blocked.program}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Client Identifier</div>
                    <div className="card-value">{selectedSession.blocked.client_identifier}</div>
                  </div>
                  <div className="detail-card">
                    <div className="card-label">Logon Time</div>
                    <div className="card-value">
                      {selectedSession.blocked.logon_time ? 
                        new Date(selectedSession.blocked.logon_time).toLocaleString() : 
                        'Unknown'
                      }
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ 
                background: selectedSession.relationship_type === 'you_are_blocking' ? '#fef2f2' : '#fef3c7', 
                border: `1px solid ${selectedSession.relationship_type === 'you_are_blocking' ? '#fca5a5' : '#fbbf24'}`, 
                borderRadius: '8px', 
                padding: '12px',
                fontSize: '13px',
                color: selectedSession.relationship_type === 'you_are_blocking' ? '#dc2626' : '#92400e'
              }}>
                <strong>Blocking Status:</strong> {selectedSession.blocking_status}
              </div>
            </>
          )}
        </DetailsContent>
      </DetailsModal>
    </BlockingSessionsContainer>
  );
};

export default BlockingSessionsCard;