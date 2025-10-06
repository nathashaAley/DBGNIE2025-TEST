import React, { useState, useEffect, useCallback } from 'react';
import styled from 'styled-components';
import { Users, Activity, Clock, Database, RotateCw, AlertTriangle, TrendingUp, User } from 'lucide-react';

const ActiveSessionsContainer = styled.div`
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
  flex-shrink: 0;
  
  .left {
    display: flex;
    align-items: center;
    gap: 12px;
    
    .icon {
      width: 32px;
      height: 32px;
      background: linear-gradient(135deg, #10b981, #059669);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }
    
    .title {
      h3 {
        color: #111827;
        font-size: 16px;
        font-weight: 700;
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

const MetricsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 16px;
  flex-shrink: 0;
`;

const MetricCard = styled.div`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px;
  text-align: center;
  
  .value {
    font-size: 18px;
    font-weight: 700;
    color: #1e293b;
    margin: 0 0 2px 0;
  }
  
  .label {
    font-size: 10px;
    color: #64748b;
    margin: 0;
    font-weight: 500;
  }
`;

const SessionsList = styled.div`
  flex: 1;
  overflow-y: auto;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
  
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
  background: white;
  border-bottom: 1px solid #e5e7eb;
  padding: 12px;
  display: flex;
  align-items: center;
  justify-content: between;
  gap: 12px;
  position: relative;
  
  &:last-child {
    border-bottom: none;
  }
  
  &:hover {
    background: #f9fafb;
  }

  &.active::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 3px;
    background: #10b981;
  }
`;

const SessionInfo = styled.div`
  flex: 1;
  min-width: 0;
  
  .session-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }
  
  .session-id {
    font-size: 12px;
    font-weight: 600;
    color: #1e293b;
    margin: 0;
  }
  
  .username-badge {
    background: #e0f2fe;
    color: #0369a1;
    font-size: 9px;
    padding: 1px 6px;
    border-radius: 4px;
    font-weight: 500;
  }
  
  .session-details {
    font-size: 10px;
    color: #6b7280;
    margin: 0 0 2px 0;
    line-height: 1.3;
  }
  
  .sql-info {
    font-size: 9px;
    color: #7c3aed;
    margin: 0;
    font-family: monospace;
    background: #f3f4f6;
    padding: 2px 4px;
    border-radius: 3px;
    display: inline-block;
  }
`;

const SessionStatus = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 600;
  
  &.active {
    background: #dcfce7;
    color: #166534;
  }
  
  &.idle {
    background: #fef3c7;
    color: #92400e;
  }
`;

const RefreshButton = styled.button`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 6px;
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

const LoadingState = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #6b7280;
  
  .spinner {
    animation: spin 1s linear infinite;
    margin-bottom: 8px;
  }
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

const EmptyState = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #6b7280;
  text-align: center;
  
  .title {
    font-size: 14px;
    font-weight: 600;
    color: #374151;
    margin: 8px 0 4px 0;
  }
  
  .subtitle {
    font-size: 12px;
    margin: 0;
  }
`;

const SQLExecutionTrendingCard = ({ user, connectedDatabase, databases }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sessionsData, setSessionsData] = useState([]);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [metrics, setMetrics] = useState({
    total: 0,
    active: 0,
    idle: 0
  });

  // Get connected database info
  const connectedDbInfo = databases?.find(db => 
    connectedDatabase && (
      connectedDatabase.has?.(db.id) || 
      connectedDatabase === db.id ||
      (Array.isArray(connectedDatabase) && connectedDatabase.includes(db.id))
    )
  );


  const fetchActiveSessions = useCallback(async () => {
    if (!connectedDbInfo) {
      setSessionsData([]);
      setMetrics({ total: 0, active: 0, idle: 0 });
      setLastRefresh(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Load API service
      if (!window.api) {
        const { default: api } = await import('../../services/api.js');
        window.api = api;
      }

      const response = await window.api.get(`/api/auth/active-sessions/${connectedDbInfo.id}/`);
      
      if (response.data.success) {
        const sessions = response.data.sessions;
        const apiMetrics = response.data.metrics;
        
        // Transform API data to component format
        const transformedSessions = sessions.map(session => ({
          sid: session.sid,
          serial: session.serial,
          username: session.username,
          program: session.program,
          machine: session.machine,
          status: session.status === 'inactive' ? 'idle' : session.status,
          logon_time: session.logon_time,
          last_call: new Date().toISOString(),
          sql_id: session.sql_id
        }));
        
        setSessionsData(transformedSessions);
        setMetrics({
          total: apiMetrics.total,
          active: apiMetrics.active,
          idle: apiMetrics.idle
        });
        setLastRefresh(new Date());
        
      } else {
        throw new Error(response.data.error || 'Failed to fetch active sessions');
      }
      
    } catch (err) {
      console.error('Error fetching active sessions:', err);
      setError(err.response?.data?.error || err.message || 'Failed to fetch active sessions');
      setSessionsData([]);
      setMetrics({ total: 0, active: 0, idle: 0 });
      setLastRefresh(null);
    } finally {
      setLoading(false);
    }
  }, [connectedDbInfo]);

  // Load data only when database connection changes
  useEffect(() => {
    fetchActiveSessions();
  }, [fetchActiveSessions]);

  const formatDuration = (startTime) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now - start;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffHours > 0) {
      return `${diffHours}h ${diffMins % 60}m`;
    }
    return `${diffMins}m`;
  };

  return (
    <ActiveSessionsContainer>
      <CardHeader>
        <div className="left">
          <div className="icon">
            <Users size={18} />
          </div>
          <div className="title">
            <h3>Active Sessions</h3>
            <p className="subtitle">
              {connectedDbInfo ? (
                lastRefresh ? 
                  `${connectedDbInfo.db_name} - Last updated: ${lastRefresh.toLocaleTimeString()}` :
                  `${connectedDbInfo.db_name} - User Sessions`
              ) : 'Connect to database to view sessions'}
            </p>
          </div>
        </div>
        
        <div className="right">
          <RefreshButton onClick={fetchActiveSessions} disabled={loading} loading={loading}>
            <RotateCw size={14} />
          </RefreshButton>
        </div>
      </CardHeader>

      <MetricsGrid>
        <MetricCard>
          <p className="value">{metrics.total}</p>
          <p className="label">Total Sessions</p>
        </MetricCard>
        <MetricCard>
          <p className="value" style={{ color: '#10b981' }}>{metrics.active}</p>
          <p className="label">Active</p>
        </MetricCard>
        <MetricCard>
          <p className="value" style={{ color: '#f59e0b' }}>{metrics.idle}</p>
          <p className="label">Idle</p>
        </MetricCard>
      </MetricsGrid>

      {!connectedDbInfo ? (
        <EmptyState>
          <Database size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
          <div className="title">No Database Connected</div>
          <div className="subtitle">Connect to a database to view active sessions</div>
        </EmptyState>
      ) : loading ? (
        <LoadingState>
          <RotateCw className="spinner" size={24} />
          <div>Loading active sessions...</div>
        </LoadingState>
      ) : error ? (
        <EmptyState>
          <AlertTriangle size={32} style={{ color: '#ef4444', opacity: 0.6, marginBottom: '8px' }} />
          <div className="title">Error Loading Sessions</div>
          <div className="subtitle">{error}</div>
        </EmptyState>
      ) : sessionsData.length === 0 ? (
        <EmptyState>
          <Users size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
          <div className="title">No Active Sessions</div>
          <div className="subtitle">No user sessions found in this database</div>
        </EmptyState>
      ) : (
        <SessionsList>
          {sessionsData.map((session) => (
            <SessionItem 
              key={`${session.sid}_${session.serial}`} 
              className={session.status}
            >
              <SessionInfo>
                <div className="session-header">
                  <p className="session-id">SID: {session.sid} • Serial: {session.serial}</p>
                  <span className="username-badge">{session.username}</span>
                </div>
                <p className="session-details">
                  <strong>{session.program}</strong> from {session.machine}
                  <br />
                  Connected: {formatDuration(session.logon_time)}
                </p>
                {session.sql_id && (
                  <p className="sql-info">
                    Current SQL: {session.sql_id}
                  </p>
                )}
              </SessionInfo>
              <SessionStatus className={session.status}>
                {session.status === 'active' && <Activity size={8} />}
                {session.status === 'idle' && <Clock size={8} />}
                {session.status.toUpperCase()}
              </SessionStatus>
            </SessionItem>
          ))}
        </SessionsList>
      )}
    </ActiveSessionsContainer>
  );
};

export default SQLExecutionTrendingCard;