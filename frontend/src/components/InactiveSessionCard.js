import React, { useState, useCallback } from 'react';
import styled from 'styled-components';
import { UserX, Download, Search, X, AlertCircle, CheckCircle, Filter, Trash2, Shield, AlertTriangle, Info } from 'lucide-react';
import api from '../services/api';

// Styled Components
const Modal = styled.div`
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
  opacity: ${props => props.show ? 1 : 0};
  visibility: ${props => props.show ? 'visible' : 'hidden'};
  transition: all 0.3s ease;
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 16px;
  width: 95%;
  max-width: 1200px;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transform: ${props => props.show ? 'scale(1)' : 'scale(0.9)'};
  transition: transform 0.3s ease;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
`;

const ModalHeader = styled.div`
  padding: 24px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const ModalBody = styled.div`
  padding: 24px;
  overflow-y: auto;
  flex: 1;

  &::-webkit-scrollbar {
    width: 8px;
  }

  &::-webkit-scrollbar-track {
    background: #f3f4f6;
    border-radius: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: #d1d5db;
    border-radius: 4px;

    &:hover {
      background: #9ca3af;
    }
  }

  scrollbar-width: thin;
  scrollbar-color: #d1d5db #f3f4f6;
`;

const FilterSection = styled.div`
  margin-bottom: 24px;
  padding: 20px;
  background: #f9fafb;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
`;

const FilterRow = styled.div`
  display: flex;
  gap: 16px;
  align-items: flex-end;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const FormGroup = styled.div`
  flex: 1;

  label {
    display: block;
    color: #374151;
    font-weight: 600;
    margin-bottom: 8px;
    font-size: 14px;
  }

  input, select {
    width: 100%;
    padding: 12px 16px;
    border: 2px solid #e5e7eb;
    border-radius: 8px;
    font-size: 14px;
    transition: border-color 0.2s;

    &:focus {
      outline: none;
      border-color: #f97316;
    }
  }
`;

const Button = styled.button`
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 8px;

  &.primary {
    background: linear-gradient(135deg, #f97316, #dc2626);
    color: white;

    &:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(249, 115, 22, 0.3);
    }
  }

  &.secondary {
    background: #f3f4f6;
    color: #374151;

    &:hover {
      background: #e5e7eb;
    }
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none !important;
  }
`;

const LoadingSpinner = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 40px;

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid #e5e7eb;
    border-top-color: #f97316;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

const Message = styled.div`
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;

  &.success {
    background: #d1fae5;
    color: #065f46;
    border: 1px solid #a7f3d0;
  }

  &.error {
    background: #fee2e2;
    color: #991b1b;
    border: 1px solid #fecaca;
  }
`;

const SessionTable = styled.div`
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
  margin-top: 20px;
`;

const TableHeader = styled.div`
  display: grid;
  grid-template-columns: 80px 100px 120px 120px 100px 140px 200px 140px 120px;
  background: #f97316;
  color: white;
  padding: 16px;
  font-weight: 600;
  font-size: 13px;

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
    .header-cell:not(:first-child) {
      display: none;
    }
  }
`;

const TableRow = styled.div`
  display: grid;
  grid-template-columns: 80px 100px 120px 120px 100px 140px 200px 140px 120px;
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
  transition: background 0.2s;
  align-items: center;

  &:hover {
    background: #fef3f2;
  }

  &:last-child {
    border-bottom: none;
  }

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
    gap: 8px;

    .cell {
      &::before {
        content: attr(data-label);
        font-weight: 600;
        color: #6b7280;
        margin-right: 8px;
      }
    }
  }
`;

const Cell = styled.div`
  color: #374151;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.highlight {
    color: #dc2626;
    font-weight: 600;
  }
`;

const StatsBanner = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
`;

const StatCard = styled.div`
  background: linear-gradient(135deg, #fef3f2, #fee2e2);
  border: 1px solid #fecaca;
  border-radius: 8px;
  padding: 12px 16px;

  .stat-value {
    font-size: 24px;
    font-weight: 700;
    color: #dc2626;
    margin-bottom: 2px;
  }

  .stat-label {
    font-size: 12px;
    color: #6b7280;
    font-weight: 500;
  }
`;

const SafetyBadge = styled.span`
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  display: inline-flex;
  align-items: center;
  gap: 4px;

  &.safe {
    background: #d1fae5;
    color: #065f46;
    border: 1px solid #a7f3d0;
  }

  &.caution {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fcd34d;
  }

  &.critical {
    background: #fee2e2;
    color: #991b1b;
    border: 1px solid #fecaca;
  }
`;

const ActionButton = styled.button`
  padding: 6px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 4px;

  &.kill {
    background: #fee2e2;
    color: #dc2626;
    border: 1px solid #fecaca;

    &:hover:not(:disabled) {
      background: #fecaca;
      transform: translateY(-1px);
    }
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

const FilterChips = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
`;

const FilterChip = styled.button`
  padding: 8px 16px;
  border: 2px solid ${props => props.active ? '#f97316' : '#e5e7eb'};
  background: ${props => props.active ? '#fff7ed' : 'white'};
  color: ${props => props.active ? '#f97316' : '#6b7280'};
  border-radius: 20px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 6px;

  &:hover {
    border-color: #f97316;
    background: #fff7ed;
    color: #f97316;
  }
`;

// Session categorization helper
const categorizeSession = (program) => {
  const programUpper = program?.toUpperCase() || '';

  // CRITICAL - EBS Concurrent Managers (DO NOT KILL)
  const criticalPrograms = [
    'FNDSCH', 'FNDSM', 'STANDARD@', 'OAF_CP_MGR', 'FNDIM',
    'PASMGR', 'INVMGR', 'PODAMGR', 'OAMCOLMGR', 'RCVOLTM',
    'INVTMRPM', 'FNDLIBR', 'OACORE', 'OPMN'
  ];

  // CAUTION - Important modules
  const cautionPrograms = [
    'CRM@', 'ICM@', 'IEU_', 'ALECDC', 'FNDICM'
  ];

  // Check for critical programs
  if (criticalPrograms.some(prog => programUpper.includes(prog))) {
    return {
      category: 'critical',
      level: 'DO NOT KILL',
      icon: Shield,
      color: '#991b1b',
      description: 'EBS Concurrent Manager - Critical Process'
    };
  }

  // Check for caution programs
  if (cautionPrograms.some(prog => programUpper.includes(prog))) {
    return {
      category: 'caution',
      level: 'USE CAUTION',
      icon: AlertTriangle,
      color: '#92400e',
      description: 'Important Module - Verify before killing'
    };
  }

  // SAFE - JDBC Thin Client and other user sessions
  return {
    category: 'safe',
    level: 'SAFE TO KILL',
    icon: Info,
    color: '#065f46',
    description: 'User session - Safe to terminate if inactive'
  };
};

const InactiveSessionCard = ({ onClose, connectedDatabase, databaseName }) => {
  const [schemaFilter, setSchemaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [sessionData, setSessionData] = useState(null);
  const [availableSchemas, setAvailableSchemas] = useState([]);
  const [safetyFilter, setSafetyFilter] = useState('all'); // all, safe, caution, critical
  const [killingSession, setKillingSession] = useState(null);
  const [selectedSessions, setSelectedSessions] = useState([]);

  const resetForm = () => {
    setSchemaFilter('');
    setStatusFilter('');
    setMessage({ text: '', type: '' });
    setSessionData(null);
    setAvailableSchemas([]);
    setSafetyFilter('all');
    setSelectedSessions([]);
  };

  // Kill a single session
  const killSession = async (sid, serial, program) => {
    const safety = categorizeSession(program);

    if (safety.category === 'critical') {
      showMessage('⛔ Cannot kill CRITICAL system process! This is a concurrent manager.', 'error');
      return;
    }

    const confirmMessage = safety.category === 'caution'
      ? `⚠️ CAUTION: This is an important module session.\n\nProgram: ${program}\nSID: ${sid}, Serial#: ${serial}\n\nAre you sure you want to kill this session?`
      : `Kill session?\n\nProgram: ${program}\nSID: ${sid}, Serial#: ${serial}`;

    if (!window.confirm(confirmMessage)) return;

    setKillingSession(`${sid}-${serial}`);

    try {
      const response = await api.post('/api/auth/sessions/kill/', {
        database_id: connectedDatabase,
        sid: sid,
        serial: serial
      });

      if (response.data.status === 'success') {
        showMessage(`✅ Session ${sid},${serial} killed successfully!`, 'success');
        // Remove killed session from list
        setSessionData(prev => ({
          ...prev,
          sessions: prev.sessions.filter(s => !(s.sid === sid && s.serial === serial)),
          total_inactive: prev.total_inactive - 1
        }));
      } else {
        showMessage(response.data.message || 'Failed to kill session', 'error');
      }
    } catch (error) {
      console.error('Error killing session:', error);
      showMessage(error.response?.data?.message || 'Failed to kill session', 'error');
    } finally {
      setKillingSession(null);
    }
  };

  // Bulk kill safe sessions
  const bulkKillSafeSessions = async () => {
    const safeSessions = sessionData.sessions.filter(s => categorizeSession(s.program).category === 'safe');

    if (safeSessions.length === 0) {
      showMessage('No safe sessions to kill', 'error');
      return;
    }

    const confirmMessage = `Kill ${safeSessions.length} SAFE sessions?\n\nThis will terminate all JDBC Thin Client and other user sessions.\n\nConcurrent Managers will NOT be affected.`;

    if (!window.confirm(confirmMessage)) return;

    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (const session of safeSessions) {
      try {
        const response = await api.post('/api/auth/sessions/kill/', {
          database_id: connectedDatabase,
          sid: session.sid,
          serial: session.serial
        });

        if (response.data.status === 'success') {
          successCount++;
        } else {
          failCount++;
        }
      } catch (error) {
        failCount++;
      }
    }

    setLoading(false);
    showMessage(`✅ Killed ${successCount} sessions. ${failCount > 0 ? `Failed: ${failCount}` : ''}`, 'success');

    // Refresh the list
    fetchInactiveSessions();
  };

  const handleClose = () => {
    resetForm();
    if (onClose) onClose();
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    if (type === 'success') {
      setTimeout(() => setMessage({ text: '', type: '' }), 5000);
    }
  };

  const fetchInactiveSessions = async () => {
    setLoading(true);
    setMessage({ text: '', type: '' });

    try {
      const response = await api.post('/api/auth/sessions/inactive/', {
        database_id: connectedDatabase,
        schema: schemaFilter.trim().toUpperCase() || null,
        status: statusFilter || null
      });

      if (response.data.status === 'success') {
        setSessionData(response.data);
        setAvailableSchemas(response.data.available_schemas || []);
        showMessage(response.data.message, 'success');
      } else {
        showMessage(response.data.message || 'Failed to fetch inactive sessions', 'error');
      }
    } catch (error) {
      console.error('Error fetching inactive sessions:', error);
      const errorMessage = error.response?.data?.message || 'Failed to fetch inactive sessions. Please ensure you are connected to a database.';
      showMessage(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = () => {
    if (!sessionData || !sessionData.sessions || sessionData.sessions.length === 0) {
      showMessage('No data to download', 'error');
      return;
    }

    const headers = ['SID', 'Serial#', 'Username', 'Schema', 'Status', 'Machine', 'Program', 'Safety Level', 'Logon Time', 'Last Call'];
    const csvRows = [headers.join(',')];

    sessionData.sessions.forEach(session => {
      const safety = categorizeSession(session.program);
      const row = [
        session.sid,
        session.serial,
        session.username,
        session.schemaname,
        session.status,
        `"${session.machine}"`,
        `"${session.program}"`,
        safety.level,
        session.logon_time,
        session.last_call_et
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inactive_sessions_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    showMessage('Sessions exported successfully!', 'success');
  };

  // Filter sessions based on safety filter
  const filteredSessions = sessionData?.sessions.filter(session => {
    if (safetyFilter === 'all') return true;
    const safety = categorizeSession(session.program);
    return safety.category === safetyFilter;
  }) || [];

  return (
    <Modal show={true} onClick={handleClose}>
      <ModalContent show={true} onClick={e => e.stopPropagation()}>
        <ModalHeader>
          <div>
            <h2 style={{ margin: 0, color: '#1f2937', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', fontWeight: '700', letterSpacing: '-0.01em' }}>
              <UserX size={20} color="#f97316" />
              Inactive Sessions Monitor
            </h2>
            <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '12px', fontWeight: '500', paddingLeft: '28px' }}>
              {databaseName
                ? `From: ${databaseName}`
                : 'Connect to a database'
              }
            </p>
          </div>
          <button
            onClick={handleClose}
            style={{
              padding: '6px',
              background: '#f3f4f6',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.background = '#e5e7eb'}
            onMouseLeave={(e) => e.target.style.background = '#f3f4f6'}
          >
            <X size={16} />
          </button>
        </ModalHeader>

          <ModalBody>
            {message.text && (
              <Message className={message.type}>
                {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                {message.text}
              </Message>
            )}

            <FilterSection>
              <h3 style={{ margin: '0 0 16px 0', color: '#374151', fontSize: '16px', fontWeight: '600' }}>
                Filter Options
              </h3>
              <FilterRow>
                <FormGroup>
                  <label htmlFor="schemaFilter">
                    <Filter size={14} style={{ display: 'inline', marginRight: '4px' }} />
                    Schema Name
                  </label>
                  <input
                    type="text"
                    id="schemaFilter"
                    value={schemaFilter}
                    onChange={(e) => setSchemaFilter(e.target.value)}
                    placeholder="Enter schema name (optional)"
                  />
                </FormGroup>

                <FormGroup>
                  <label htmlFor="statusFilter">Status</label>
                  <select
                    id="statusFilter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">ALL</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="ACTIVE">Active</option>
                  </select>
                </FormGroup>

                <Button
                  className="primary"
                  onClick={fetchInactiveSessions}
                  disabled={loading}
                  style={{ marginBottom: '0' }}
                >
                  <Search size={16} />
                  {loading ? 'Fetching...' : 'Fetch Sessions'}
                </Button>
              </FilterRow>
            </FilterSection>

            {loading ? (
              <LoadingSpinner>
                <div className="spinner"></div>
                <p>Fetching inactive sessions from database...</p>
              </LoadingSpinner>
            ) : sessionData && sessionData.sessions ? (
              <>
                <StatsBanner>
                  <StatCard style={{ background: 'linear-gradient(135deg, #d1fae5, #a7f3d0)', borderColor: '#10b981' }}>
                    <div className="stat-value" style={{ color: '#065f46' }}>
                      {sessionData.sessions.filter(s => categorizeSession(s.program).category === 'safe').length}
                    </div>
                    <div className="stat-label">Safe to Kill</div>
                  </StatCard>
                  <StatCard style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)', borderColor: '#f59e0b' }}>
                    <div className="stat-value" style={{ color: '#92400e' }}>
                      {sessionData.sessions.filter(s => categorizeSession(s.program).category === 'caution').length}
                    </div>
                    <div className="stat-label">Use Caution</div>
                  </StatCard>
                  <StatCard>
                    <div className="stat-value">
                      {sessionData.sessions.filter(s => categorizeSession(s.program).category === 'critical').length}
                    </div>
                    <div className="stat-label">Critical (Protected)</div>
                  </StatCard>
                  <StatCard style={{ background: 'linear-gradient(135deg, #e0e7ff, #c7d2fe)', borderColor: '#6366f1' }}>
                    <div className="stat-value" style={{ color: '#4338ca' }}>{sessionData.sessions.length}</div>
                    <div className="stat-label">Total Displayed</div>
                  </StatCard>
                </StatsBanner>

                <FilterChips>
                  <FilterChip active={safetyFilter === 'all'} onClick={() => setSafetyFilter('all')}>
                    <Info size={14} />
                    Show All ({sessionData.sessions.length})
                  </FilterChip>
                  <FilterChip active={safetyFilter === 'safe'} onClick={() => setSafetyFilter('safe')}>
                    <CheckCircle size={14} />
                    Safe Only ({sessionData.sessions.filter(s => categorizeSession(s.program).category === 'safe').length})
                  </FilterChip>
                  <FilterChip active={safetyFilter === 'caution'} onClick={() => setSafetyFilter('caution')}>
                    <AlertTriangle size={14} />
                    Caution ({sessionData.sessions.filter(s => categorizeSession(s.program).category === 'caution').length})
                  </FilterChip>
                  <FilterChip active={safetyFilter === 'critical'} onClick={() => setSafetyFilter('critical')}>
                    <Shield size={14} />
                    Critical ({sessionData.sessions.filter(s => categorizeSession(s.program).category === 'critical').length})
                  </FilterChip>
                </FilterChips>

                {availableSchemas.length > 0 && (
                  <div style={{
                    marginBottom: '16px',
                    padding: '12px',
                    background: '#fef3f2',
                    borderRadius: '8px',
                    fontSize: '13px',
                    color: '#6b7280'
                  }}>
                    <strong>Available Schemas:</strong> {availableSchemas.join(', ')}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, color: '#374151' }}>
                    Session Results ({filteredSessions.length})
                  </h3>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {sessionData.sessions.filter(s => categorizeSession(s.program).category === 'safe').length > 0 && (
                      <Button
                        className="primary"
                        onClick={bulkKillSafeSessions}
                        disabled={loading}
                        style={{ background: 'linear-gradient(135deg, #dc2626, #991b1b)' }}
                      >
                        <Trash2 size={16} />
                        Kill All Safe Sessions ({sessionData.sessions.filter(s => categorizeSession(s.program).category === 'safe').length})
                      </Button>
                    )}
                    <Button className="secondary" onClick={downloadCSV}>
                      <Download size={16} />
                      Export CSV
                    </Button>
                  </div>
                </div>

                {filteredSessions.length === 0 ? (
                  <div style={{
                    textAlign: 'center',
                    padding: '40px',
                    color: '#6b7280',
                    background: '#f9fafb',
                    borderRadius: '12px'
                  }}>
                    No sessions found matching your filters.
                  </div>
                ) : (
                  <SessionTable>
                    <TableHeader>
                      <div className="header-cell">SID</div>
                      <div className="header-cell">Serial#</div>
                      <div className="header-cell">Username</div>
                      <div className="header-cell">Schema</div>
                      <div className="header-cell">Status</div>
                      <div className="header-cell">Machine</div>
                      <div className="header-cell">Program</div>
                      <div className="header-cell">Safety Level</div>
                      <div className="header-cell">Action</div>
                    </TableHeader>
                    {filteredSessions.map((session, index) => {
                      const safety = categorizeSession(session.program);
                      const SafetyIcon = safety.icon;
                      const isKilling = killingSession === `${session.sid}-${session.serial}`;

                      return (
                        <TableRow key={index}>
                          <Cell className="cell highlight" data-label="SID:">{session.sid}</Cell>
                          <Cell className="cell" data-label="Serial#:">{session.serial}</Cell>
                          <Cell className="cell" data-label="Username:">{session.username}</Cell>
                          <Cell className="cell" data-label="Schema:">{session.schemaname}</Cell>
                          <Cell className="cell highlight" data-label="Status:">{session.status}</Cell>
                          <Cell className="cell" data-label="Machine:" title={session.machine}>{session.machine}</Cell>
                          <Cell className="cell" data-label="Program:" title={session.program}>{session.program}</Cell>
                          <Cell className="cell" data-label="Safety:">
                            <SafetyBadge className={safety.category} title={safety.description}>
                              <SafetyIcon size={10} />
                              {safety.level}
                            </SafetyBadge>
                          </Cell>
                          <Cell className="cell" data-label="Action:">
                            <ActionButton
                              className="kill"
                              onClick={() => killSession(session.sid, session.serial, session.program)}
                              disabled={safety.category === 'critical' || isKilling}
                              title={safety.category === 'critical' ? 'Cannot kill critical system process' : 'Kill this session'}
                            >
                              {isKilling ? (
                                <>
                                  <div className="spinner" style={{ width: '12px', height: '12px', border: '2px solid #fecaca', borderTopColor: '#dc2626' }}></div>
                                  Killing...
                                </>
                              ) : (
                                <>
                                  <Trash2 size={12} />
                                  Kill
                                </>
                              )}
                            </ActionButton>
                          </Cell>
                        </TableRow>
                      );
                    })}
                  </SessionTable>
                )}
              </>
            ) : null}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default InactiveSessionCard;
