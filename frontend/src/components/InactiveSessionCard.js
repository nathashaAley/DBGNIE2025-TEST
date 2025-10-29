import React, { useState, useCallback } from 'react';
import styled from 'styled-components';
import { UserX, Download, Search, X, AlertCircle, CheckCircle, Filter } from 'lucide-react';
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
  grid-template-columns: 120px 150px 150px 150px 120px 150px 1fr;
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
  grid-template-columns: 120px 150px 150px 150px 120px 150px 1fr;
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
  transition: background 0.2s;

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
  border-radius: 12px;
  padding: 20px;

  .stat-value {
    font-size: 32px;
    font-weight: 700;
    color: #dc2626;
    margin-bottom: 4px;
  }

  .stat-label {
    font-size: 14px;
    color: #6b7280;
    font-weight: 500;
  }
`;

const InactiveSessionCard = ({ onClose, connectedDatabase, databaseName }) => {
  const [schemaFilter, setSchemaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [sessionData, setSessionData] = useState(null);
  const [availableSchemas, setAvailableSchemas] = useState([]);

  const resetForm = () => {
    setSchemaFilter('');
    setStatusFilter('');
    setMessage({ text: '', type: '' });
    setSessionData(null);
    setAvailableSchemas([]);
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

    const headers = ['SID', 'Serial#', 'Username', 'Schema', 'Status', 'Machine', 'Program', 'Logon Time', 'Last Call'];
    const csvRows = [headers.join(',')];

    sessionData.sessions.forEach(session => {
      const row = [
        session.sid,
        session.serial,
        session.username,
        session.schemaname,
        session.status,
        `"${session.machine}"`,
        `"${session.program}"`,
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

  return (
    <Modal show={true} onClick={handleClose}>
      <ModalContent show={true} onClick={e => e.stopPropagation()}>
        <ModalHeader>
          <div>
            <h2 style={{ margin: 0, color: '#1f2937', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
              <UserX size={24} color="#f97316" />
              Inactive Sessions Monitor
            </h2>
            <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500', paddingLeft: '36px' }}>
              {databaseName
                ? `From: ${databaseName}`
                : 'Connect to a database'
              }
            </p>
          </div>
          <Button className="secondary" onClick={handleClose}>
            <X size={20} />
          </Button>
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
                  <StatCard>
                    <div className="stat-value">{sessionData.total_inactive || 0}</div>
                    <div className="stat-label">Total Inactive Sessions</div>
                  </StatCard>
                  <StatCard>
                    <div className="stat-value">{sessionData.unique_schemas || 0}</div>
                    <div className="stat-label">Unique Schemas</div>
                  </StatCard>
                  <StatCard>
                    <div className="stat-value">{sessionData.sessions.length}</div>
                    <div className="stat-label">Filtered Results</div>
                  </StatCard>
                </StatsBanner>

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

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ margin: 0, color: '#374151' }}>
                    Session Results ({sessionData.sessions.length})
                  </h3>
                  <Button className="secondary" onClick={downloadCSV}>
                    <Download size={16} />
                    Export CSV
                  </Button>
                </div>

                {sessionData.sessions.length === 0 ? (
                  <div style={{
                    textAlign: 'center',
                    padding: '40px',
                    color: '#6b7280',
                    background: '#f9fafb',
                    borderRadius: '12px'
                  }}>
                    No inactive sessions found matching your criteria.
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
                    </TableHeader>
                    {sessionData.sessions.map((session, index) => (
                      <TableRow key={index}>
                        <Cell className="cell highlight" data-label="SID:">{session.sid}</Cell>
                        <Cell className="cell" data-label="Serial#:">{session.serial}</Cell>
                        <Cell className="cell" data-label="Username:">{session.username}</Cell>
                        <Cell className="cell" data-label="Schema:">{session.schemaname}</Cell>
                        <Cell className="cell highlight" data-label="Status:">{session.status}</Cell>
                        <Cell className="cell" data-label="Machine:">{session.machine}</Cell>
                        <Cell className="cell" data-label="Program:" title={session.program}>{session.program}</Cell>
                      </TableRow>
                    ))}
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
