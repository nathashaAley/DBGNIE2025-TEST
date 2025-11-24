import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { AlertTriangle } from 'lucide-react';
import api from '../services/api';

const IndicatorContainer = styled.div`
  position: relative;
  display: inline-block;
`;

const IndicatorBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
  border: 1px solid #f59e0b;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: #92400e;
  cursor: pointer;
  transition: all 0.2s;
  animation: pulse 2s ease-in-out infinite;

  &:hover {
    background: linear-gradient(135deg, #fde68a 0%, #fcd34d 100%);
    box-shadow: 0 2px 8px rgba(245, 158, 11, 0.25);
  }

  @keyframes pulse {
    0%, 100% {
      box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.4);
    }
    50% {
      box-shadow: 0 0 0 4px rgba(245, 158, 11, 0);
    }
  }

  .icon {
    color: #f59e0b;
    flex-shrink: 0;
  }
`;

const Tooltip = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 12px;
  min-width: 280px;
  max-width: 400px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  animation: slideDown 0.2s ease-out;

  @keyframes slideDown {
    from {
      opacity: 0;
      transform: translateY(-5px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const TooltipHeader = styled.div`
  font-weight: 600;
  font-size: 14px;
  color: #92400e;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const SessionList = styled.div`
  margin-top: 8px;
`;

const SessionItem = styled.div`
  padding: 8px;
  background: #fef3c7;
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 12px;

  &:last-child {
    margin-bottom: 0;
  }

  .label {
    font-weight: 600;
    color: #78350f;
    margin-bottom: 2px;
  }

  .value {
    color: #92400e;
    word-break: break-all;
  }
`;

const ConcurrentSessionIndicator = () => {
  const [hasConcurrentSessions, setHasConcurrentSessions] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    console.log('🎯 ConcurrentSessionIndicator mounted');

    // Wait 2 seconds after mount before first check to let login complete
    const initialTimeout = setTimeout(() => {
      checkConcurrentSessions();
    }, 2000);

    // Poll every 10 seconds after that
    const interval = setInterval(checkConcurrentSessions, 10000);

    return () => {
      console.log('🎯 ConcurrentSessionIndicator unmounted');
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, []);

  const checkConcurrentSessions = async () => {
    try {
      console.log('🔍 Checking for concurrent sessions...');
      const response = await api.get('/api/auth/check-concurrent-sessions/');
      console.log('📡 Concurrent sessions response:', response.data);
      if (response.data.success) {
        setHasConcurrentSessions(response.data.has_concurrent_sessions);
        setSessionCount(response.data.concurrent_session_count);
        setSessions(response.data.sessions || []);

        if (response.data.has_concurrent_sessions) {
          console.log('⚠️ Concurrent sessions detected:', response.data.sessions);
        } else {
          console.log('✅ No concurrent sessions');
        }
      }
    } catch (error) {
      console.error('❌ Error checking concurrent sessions:', error);
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const getBrowserName = (userAgent) => {
    if (userAgent.includes('Edg')) return 'Edge';
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    return 'Unknown Browser';
  };

  if (!hasConcurrentSessions) {
    return null;
  }

  return (
    <IndicatorContainer
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <IndicatorBadge>
        <AlertTriangle className="icon" size={16} />
        Concurrent Login Detected
      </IndicatorBadge>

      {showTooltip && (
        <Tooltip>
          <TooltipHeader>
            <AlertTriangle size={16} />
            {sessionCount} Other Active Session{sessionCount > 1 ? 's' : ''}
          </TooltipHeader>
          <div style={{ fontSize: '12px', color: '#78350f', marginBottom: '8px' }}>
            Your account is logged in from {sessionCount} other location{sessionCount > 1 ? 's' : ''}.
          </div>
          <SessionList>
            {sessions.map((session, index) => (
              <SessionItem key={index}>
                <div className="label">Browser:</div>
                <div className="value">{getBrowserName(session.user_agent)}</div>
                <div className="label" style={{ marginTop: '4px' }}>IP Address:</div>
                <div className="value">{session.ip_address}</div>
                <div className="label" style={{ marginTop: '4px' }}>Last Active:</div>
                <div className="value">{formatTime(session.last_activity)}</div>
              </SessionItem>
            ))}
          </SessionList>
        </Tooltip>
      )}
    </IndicatorContainer>
  );
};

export default ConcurrentSessionIndicator;
