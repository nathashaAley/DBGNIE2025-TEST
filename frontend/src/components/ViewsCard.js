import React, { useState, useCallback, useEffect } from 'react';
import styled from 'styled-components';
import { Eye, Download, FileText, Code, X, AlertCircle, CheckCircle, Search, Copy, AlignLeft, Columns, GitBranch, MessageSquare } from 'lucide-react';
import api from '../services/api';

// Styled Components
const CardContainer = styled.div`
  background: linear-gradient(135deg, #94a3b8 0%, #64748b 100%);
  border-radius: 16px;
  padding: 24px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(148, 163, 184, 0.3);
  position: relative;
  z-index: 1;
  pointer-events: auto;
  user-select: none;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 25px rgba(148, 163, 184, 0.4);
  }

  &:active {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(148, 163, 184, 0.5);
  }
`;

const CardIcon = styled.div`
  width: 48px;
  height: 48px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  color: white;
`;

const CardTitle = styled.h3`
  color: white;
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 8px 0;
`;

const CardDescription = styled.p`
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
  margin: 0;
  line-height: 1.4;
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
  max-width: 1000px;
  max-height: 85vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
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
      width: 28px;
      height: 28px;
      color: #6b7280;
    }
  }
`;

const ModalBody = styled.div`
  padding: 32px;
  flex: 1;
  overflow-y: auto;
  min-height: 0;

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

    &:hover {
      background: #94a3b8;
    }
  }

  /* Firefox scrollbar */
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f1f5f9;
`;

const FormGroup = styled.div`
  margin-bottom: 20px;

  label {
    display: block;
    color: #374151;
    font-weight: 600;
    margin-bottom: 8px;
    font-size: 14px;
  }

  input {
    width: 100%;
    padding: 12px 16px;
    border: 2px solid #e5e7eb;
    border-radius: 8px;
    font-size: 14px;
    transition: border-color 0.2s;

    &:focus {
      outline: none;
      border-color: #94a3b8;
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
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;

  &.primary {
    background: ${props => props.disabled ? '#9ca3af' : 'linear-gradient(135deg, #94a3b8, #64748b)'};
    color: white;

    &:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(148, 163, 184, 0.3);
    }
  }

  &.secondary {
    background: #f3f4f6;
    color: #374151;
    border: 1px solid #e5e7eb;

    &:hover:not(:disabled) {
      background: #e5e7eb;
      border-color: #d1d5db;
    }
  }

  &.action {
    background: #f3f4f6;
    color: #374151;
    border: 1px solid #e5e7eb;
    padding: 8px 12px;
    font-size: 12px;

    &:hover:not(:disabled) {
      background: #e5e7eb;
      border-color: #d1d5db;
    }
  }

  &:disabled {
    opacity: 0.7;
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
    border-top-color: #94a3b8;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

const ResultSection = styled.div`
  margin-top: 24px;
  border-top: 1px solid #e5e7eb;
  padding-top: 24px;
`;

const ViewInfoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
  padding: 20px;
  background: #f8fafc;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
`;

const ViewInfoItem = styled.div`
  .label {
    font-size: 12px;
    color: #94a3b8;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }

  .value {
    font-size: 14px;
    color: #1f2937;
    font-weight: 500;
  }
`;

const ViewTabs = styled.div`
  display: flex;
  border-bottom: 2px solid #e5e7eb;
  margin-bottom: 20px;
  gap: 8px;
`;

const ViewTab = styled.button`
  padding: 12px 16px;
  border: none;
  background: ${props => props.active ? '#94a3b8' : 'transparent'};
  color: ${props => props.active ? 'white' : '#94a3b8'};
  font-weight: 600;
  border-radius: 8px 8px 0 0;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;

  &:hover {
    background: ${props => props.active ? '#94a3b8' : '#f3f4f6'};
    color: ${props => props.active ? 'white' : '#374151'};
  }
`;

const ViewTabContent = styled.div`
  display: ${props => props.active ? 'block' : 'none'};
`;

const ViewDDLContainer = styled.div`
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
`;

const ViewDDLHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: linear-gradient(135deg, #94a3b8, #64748b);
  color: white;

  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
  }

  .actions {
    display: flex;
    gap: 8px;
  }
`;

const ViewDDLContent = styled.div`
  background: #1e293b;
  padding: 20px;
  max-height: 500px;
  overflow-y: auto;

  /* Enhanced scrollbar styling */
  &::-webkit-scrollbar {
    width: 8px;
  }

  &::-webkit-scrollbar-track {
    background: #374151;
    border-radius: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: #6b7280;
    border-radius: 4px;

    &:hover {
      background: #9ca3af;
    }
  }

  /* Firefox scrollbar */
  scrollbar-width: thin;
  scrollbar-color: #6b7280 #374151;

  textarea {
    width: 100%;
    background: transparent;
    border: none;
    color: #e2e8f0;
    font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', 'Courier New', monospace;
    font-size: 12px;
    line-height: 1.4;
    resize: none;
    min-height: 450px;
    max-height: 450px;
    white-space: pre;
    overflow-y: auto;

    &:focus {
      outline: none;
    }

    /* Scrollbar styling for textarea */
    &::-webkit-scrollbar {
      width: 6px;
    }

    &::-webkit-scrollbar-track {
      background: #374151;
      border-radius: 3px;
    }

    &::-webkit-scrollbar-thumb {
      background: #6b7280;
      border-radius: 3px;

      &:hover {
        background: #9ca3af;
      }
    }
  }
`;

const ColumnsTable = styled.div`
  max-height: 400px;
  overflow-y: auto;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);

  /* Enhanced scrollbar styling */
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

    &:hover {
      background: #94a3b8;
    }
  }

  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f1f5f9;

  table {
    width: 100%;
    border-collapse: collapse;
    background: white;

    th {
      background: #f8fafc;
      color: #374151;
      font-weight: 600;
      padding: 12px 16px;
      text-align: left;
      border-bottom: 2px solid #e5e7eb;
      font-size: 14px;
      position: sticky;
      top: 0;
      z-index: 1;
    }

    td {
      padding: 12px 16px;
      border-bottom: 1px solid #f3f4f6;
      color: #1f2937;
      font-size: 14px;
    }

    tr:hover {
      background: #f8fafc;
    }
  }
`;

const DependenciesList = styled.div`
  display: grid;
  gap: 8px;
  max-height: 400px;
  overflow-y: auto;

  /* Enhanced scrollbar styling */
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

    &:hover {
      background: #94a3b8;
    }
  }

  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f1f5f9;
`;

const DependencyItem = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  font-weight: 500;

  .type {
    background: #94a3b8;
    color: white;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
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

const NoData = styled.div`
  text-align: center;
  padding: 40px;
  color: #94a3b8;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
`;

const ViewsCard = ({ onClose, databaseId, databaseName }) => {
  const [showModal, setShowModal] = useState(false);
  const [viewName, setViewName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [viewData, setViewData] = useState(null);
  const [activeTab, setActiveTab] = useState('ddl');

  useEffect(() => {
    console.log('🚀 ViewsCard: Component mounted!');
    return () => {
      console.log('🔄 ViewsCard: Component unmounting');
    };
  }, []);

  const handleCardClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('🎯 ViewsCard: Card clicked!');
    setShowModal(true);
  };

  const openModal = useCallback(() => {
    console.log('ViewsCard: Opening modal via openModal');
    setShowModal(true);
  }, []);

  const closeModal = useCallback(() => {
    console.log('ViewsCard: Closing modal');
    setShowModal(false);
    resetForm();
  }, []);

  const resetForm = () => {
    setViewName('');
    setMessage({ text: '', type: '' });
    setViewData(null);
    setActiveTab('ddl');
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    if (type === 'success') {
      setTimeout(() => setMessage({ text: '', type: '' }), 5000);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!viewName.trim()) {
      showMessage('View name is required', 'error');
      return;
    }

    setLoading(true);
    setMessage({ text: '', type: '' });

    try {
      const response = await api.post('/api/auth/views/fetch/', {
        viewName: viewName.trim(),
        database_id: databaseId
      });

      if (response.data.status === 'success') {
        setViewData(response.data);
        showMessage(response.data.message, 'success');
        setActiveTab('ddl');
      } else {
        showMessage(response.data.message || 'Failed to fetch view', 'error');
      }
    } catch (error) {
      console.error('Error fetching view:', error);
      const errorMessage = error.response?.data?.message || 'Failed to fetch view. Please try again.';
      showMessage(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyViewDDL = () => {
    if (viewData && viewData.data.ddl) {
      navigator.clipboard.writeText(viewData.data.ddl).then(() => {
        showMessage('DDL copied to clipboard!', 'success');
      }).catch(() => {
        showMessage('Failed to copy DDL', 'error');
      });
    }
  };

  const formatViewDDL = () => {
    if (viewData && viewData.data.ddl) {
      const formatted = viewData.data.ddl
        .replace(/\s+/g, ' ')
        .replace(/,/g, ',\n    ')
        .replace(/FROM/gi, '\nFROM')
        .replace(/WHERE/gi, '\nWHERE')
        .replace(/GROUP BY/gi, '\nGROUP BY')
        .replace(/ORDER BY/gi, '\nORDER BY')
        .replace(/UNION/gi, '\nUNION')
        .replace(/SELECT/gi, 'SELECT\n    ')
        .trim();

      setViewData(prev => ({
        ...prev,
        data: {
          ...prev.data,
          ddl: formatted
        }
      }));
      showMessage('DDL formatted successfully!', 'success');
    }
  };

  const downloadViewDDL = async () => {
    if (!viewData) return;

    try {
      const response = await api.post('/api/auth/views/download/', {
        viewName: viewData.data.viewName,
        ddlContent: viewData.data.ddl,
        database_id: databaseId
      });

      if (response.data.status === 'success') {
        showMessage(`File saved: ${response.data.message}`, 'success');

        // Also trigger browser download
        const blob = new Blob([viewData.data.ddl], { type: 'text/sql' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${viewData.data.viewName}_VIEW.sql`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } else {
        showMessage(response.data.message, 'error');
      }
    } catch (error) {
      console.error('Download error:', error);
      showMessage('Failed to download file.', 'error');
    }
  };

  console.log('🔄 ViewsCard: Rendering, showModal =', showModal, 'onClose =', !!onClose);

  // If onClose is provided, render just the modal content (for dashboard integration)
  if (onClose) {
    return (
      <ModalOverlay onClick={onClose}>
        <ModalContent onClick={e => e.stopPropagation()} style={{
          maxWidth: '1000px',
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
                background: 'linear-gradient(135deg, #94a3b8, #64748b)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 6px 15px rgba(148, 163, 184, 0.25)'
              }}>
                <Eye size={20} />
              </div>
              <div>
                <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                  Database Views Fetcher
                </h2>
                <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                  {databaseName &&
                    `From: ${databaseName || 'Connected Database'}`
                  }
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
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

          <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
            <div style={{ padding: '32px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
          {message.text && (
            <div style={{
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: message.type === 'success' ? '#d1fae5' : '#fee2e2',
              color: message.type === 'success' ? '#065f46' : '#991b1b',
              border: `1px solid ${message.type === 'success' ? '#a7f3d0' : '#fecaca'}`
            }}>
              {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              {message.text}
            </div>
          )}

          {loading ? (
            <LoadingSpinner>
              <div className="spinner"></div>
              <p>Fetching view from database...</p>
            </LoadingSpinner>
          ) : (
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{
                  display: 'block',
                  color: '#374151',
                  fontWeight: '600',
                  marginBottom: '8px',
                  fontSize: '14px'
                }}>
                  View Name
                </label>
                <input
                  type="text"
                  id="viewName"
                  value={viewName}
                  onChange={(e) => setViewName(e.target.value)}
                  placeholder="Enter view name (e.g., USER_TABLES, ALL_OBJECTS)"
                  autoComplete="off"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    border: '2px solid #e5e7eb',
                    borderRadius: '8px',
                    fontSize: '14px',
                    transition: 'border-color 0.2s',
                    outline: 'none'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#94a3b8'}
                  onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="submit"
                  disabled={loading || !viewName.trim()}
                  style={{
                    padding: '12px 24px',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: '600',
                    cursor: loading || !viewName.trim() ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: loading || !viewName.trim() ? '#9ca3af' : 'linear-gradient(135deg, #94a3b8, #64748b)',
                    color: 'white',
                    transition: 'all 0.2s',
                    opacity: loading || !viewName.trim() ? 0.7 : 1
                  }}
                  onMouseEnter={(e) => {
                    if (!loading && viewName.trim()) {
                      e.target.style.transform = 'translateY(-1px)';
                      e.target.style.boxShadow = '0 4px 12px rgba(107, 114, 128, 0.3)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = 'none';
                    e.target.style.boxShadow = 'none';
                  }}
                >
                  <Search size={16} />
                  {loading ? 'Fetching...' : 'Fetch View'}
                </button>
              </div>
            </form>
          )}

          {viewData && viewData.data && (
            <ResultSection>
              <ViewInfoGrid>
                <ViewInfoItem>
                  <div className="label">View Name</div>
                  <div className="value">{viewData.data.viewName}</div>
                </ViewInfoItem>
                <ViewInfoItem>
                  <div className="label">Database Instance</div>
                  <div className="value">{viewData.instance}</div>
                </ViewInfoItem>
                <ViewInfoItem>
                  <div className="label">Status</div>
                  <div className="value">{viewData.data.status}</div>
                </ViewInfoItem>
                <ViewInfoItem>
                  <div className="label">Columns</div>
                  <div className="value">{viewData.data.columnCount}</div>
                </ViewInfoItem>
                <ViewInfoItem>
                  <div className="label">Created</div>
                  <div className="value">{viewData.data.created || 'N/A'}</div>
                </ViewInfoItem>
                <ViewInfoItem>
                  <div className="label">Last Modified</div>
                  <div className="value">{viewData.data.lastModified || 'N/A'}</div>
                </ViewInfoItem>
              </ViewInfoGrid>

              <ViewTabs>
                <ViewTab active={activeTab === 'ddl'} onClick={() => setActiveTab('ddl')}>
                  <Code size={16} />
                  DDL
                </ViewTab>
                <ViewTab active={activeTab === 'columns'} onClick={() => setActiveTab('columns')}>
                  <Columns size={16} />
                  Columns ({viewData.data.columnCount})
                </ViewTab>
                <ViewTab active={activeTab === 'dependencies'} onClick={() => setActiveTab('dependencies')}>
                  <GitBranch size={16} />
                  Dependencies ({viewData.data.dependencies?.length || 0})
                </ViewTab>
                {viewData.data.comments && (
                  <ViewTab active={activeTab === 'comments'} onClick={() => setActiveTab('comments')}>
                    <MessageSquare size={16} />
                    Comments
                  </ViewTab>
                )}
              </ViewTabs>

              <ViewTabContent active={activeTab === 'ddl'}>
                <ViewDDLContainer>
                  <ViewDDLHeader>
                    <div className="title">
                      <Code size={16} />
                      View Definition
                    </div>
                    <div className="actions">
                      <Button className="action" onClick={copyViewDDL}>
                        <Copy size={16} />
                        Copy
                      </Button>
                      <Button className="action" onClick={formatViewDDL}>
                        <AlignLeft size={16} />
                        Format
                      </Button>
                      <Button className="action" onClick={downloadViewDDL}>
                        <Download size={16} />
                        Download
                      </Button>
                    </div>
                  </ViewDDLHeader>
                  <ViewDDLContent>
                    <textarea
                      value={viewData.data.ddl}
                      readOnly
                      style={{ height: 'auto', minHeight: '300px' }}
                    />
                  </ViewDDLContent>
                </ViewDDLContainer>
              </ViewTabContent>

              <ViewTabContent active={activeTab === 'columns'}>
                {viewData.data.columns?.length > 0 ? (
                  <ColumnsTable>
                    <table>
                      <thead>
                        <tr>
                          <th>Position</th>
                          <th>Column Name</th>
                          <th>Data Type</th>
                          <th>Nullable</th>
                          <th>Comments</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewData.data.columns.map((col, index) => (
                          <tr key={index}>
                            <td>{col.position}</td>
                            <td>{col.name}</td>
                            <td>{col.type}</td>
                            <td>{col.nullable}</td>
                            <td>{col.comments || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </ColumnsTable>
                ) : (
                  <NoData>No column information available</NoData>
                )}
              </ViewTabContent>

              <ViewTabContent active={activeTab === 'dependencies'}>
                {viewData.data.dependencies?.length > 0 ? (
                  <DependenciesList>
                    {viewData.data.dependencies.map((dep, index) => (
                      <DependencyItem key={index}>
                        {dep.name}
                        <span className="type">{dep.type}</span>
                      </DependencyItem>
                    ))}
                  </DependenciesList>
                ) : (
                  <NoData>No dependencies found</NoData>
                )}
              </ViewTabContent>

              {viewData.data.comments && (
                <ViewTabContent active={activeTab === 'comments'}>
                  <div style={{
                    background: '#f8f9fa',
                    padding: '20px',
                    borderRadius: '8px',
                    borderLeft: '4px solid #6b7280',
                    lineHeight: '1.6'
                  }}>
                    <strong style={{ color: '#6b7280', fontSize: '1.1rem' }}>View Comments:</strong><br /><br />
                    {viewData.data.comments}
                  </div>
                </ViewTabContent>
              )}
            </ResultSection>
          )}
            </div>
          </ModalBody>
        </ModalContent>
      </ModalOverlay>
    );
  }

  // Original standalone card version
  return (
    <>
      <CardContainer onClick={handleCardClick}>
        <CardIcon>
          <Eye size={24} />
        </CardIcon>
        <CardTitle>Database Views</CardTitle>
        <CardDescription>
          Fetch and analyze database view definitions, columns, and dependencies from your Oracle database
        </CardDescription>
      </CardContainer>

      {showModal && (
        <ModalOverlay onClick={closeModal}>
          <ModalContent onClick={e => e.stopPropagation()} style={{
            maxWidth: '1000px',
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
                  background: 'linear-gradient(135deg, #94a3b8, #64748b)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(148, 163, 184, 0.25)'
                }}>
                  <Eye size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Database Views Fetcher
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    {databaseName &&
                      `From: ${databaseName || 'Connected Database'}`
                    }
                  </p>
                </div>
              </div>
              <button
                onClick={closeModal}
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

            <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
              <div style={{ padding: '32px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
            {message.text && (
              <div style={{
                padding: '12px 16px',
                borderRadius: '8px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: message.type === 'success' ? '#d1fae5' : '#fee2e2',
                color: message.type === 'success' ? '#065f46' : '#991b1b',
                border: `1px solid ${message.type === 'success' ? '#a7f3d0' : '#fecaca'}`
              }}>
                {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                {message.text}
              </div>
            )}

            {loading ? (
              <LoadingSpinner>
                <div className="spinner"></div>
                <p>Fetching view from database...</p>
              </LoadingSpinner>
            ) : (
              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '20px' }}>
                  <label style={{
                    display: 'block',
                    color: '#374151',
                    fontWeight: '600',
                    marginBottom: '8px',
                    fontSize: '14px'
                  }}>
                    View Name
                  </label>
                  <input
                    type="text"
                    id="viewName"
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    placeholder="Enter view name (e.g., USER_TABLES, ALL_OBJECTS)"
                    autoComplete="off"
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px',
                      transition: 'border-color 0.2s',
                      outline: 'none'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#94a3b8'}
                    onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="submit"
                    disabled={loading || !viewName.trim()}
                    style={{
                      padding: '12px 24px',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: loading || !viewName.trim() ? 'not-allowed' : 'pointer',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: loading || !viewName.trim() ? '#9ca3af' : 'linear-gradient(135deg, #94a3b8, #64748b)',
                      color: 'white',
                      transition: 'all 0.2s',
                      opacity: loading || !viewName.trim() ? 0.7 : 1
                    }}
                    onMouseEnter={(e) => {
                      if (!loading && viewName.trim()) {
                        e.target.style.transform = 'translateY(-1px)';
                        e.target.style.boxShadow = '0 4px 12px rgba(107, 114, 128, 0.3)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.transform = 'none';
                      e.target.style.boxShadow = 'none';
                    }}
                  >
                    <Search size={16} />
                    {loading ? 'Fetching...' : 'Fetch View'}
                  </button>
                </div>
              </form>
            )}

            {viewData && viewData.data && (
              <ResultSection>
                <ViewInfoGrid>
                  <ViewInfoItem>
                    <div className="label">View Name</div>
                    <div className="value">{viewData.data.viewName}</div>
                  </ViewInfoItem>
                  <ViewInfoItem>
                    <div className="label">Database Instance</div>
                    <div className="value">{viewData.instance}</div>
                  </ViewInfoItem>
                  <ViewInfoItem>
                    <div className="label">Status</div>
                    <div className="value">{viewData.data.status}</div>
                  </ViewInfoItem>
                  <ViewInfoItem>
                    <div className="label">Columns</div>
                    <div className="value">{viewData.data.columnCount}</div>
                  </ViewInfoItem>
                  <ViewInfoItem>
                    <div className="label">Created</div>
                    <div className="value">{viewData.data.created || 'N/A'}</div>
                  </ViewInfoItem>
                  <ViewInfoItem>
                    <div className="label">Last Modified</div>
                    <div className="value">{viewData.data.lastModified || 'N/A'}</div>
                  </ViewInfoItem>
                </ViewInfoGrid>

                <ViewTabs>
                  <ViewTab active={activeTab === 'ddl'} onClick={() => setActiveTab('ddl')}>
                    <Code size={16} />
                    DDL
                  </ViewTab>
                  <ViewTab active={activeTab === 'columns'} onClick={() => setActiveTab('columns')}>
                    <Columns size={16} />
                    Columns ({viewData.data.columnCount})
                  </ViewTab>
                  <ViewTab active={activeTab === 'dependencies'} onClick={() => setActiveTab('dependencies')}>
                    <GitBranch size={16} />
                    Dependencies ({viewData.data.dependencies?.length || 0})
                  </ViewTab>
                  {viewData.data.comments && (
                    <ViewTab active={activeTab === 'comments'} onClick={() => setActiveTab('comments')}>
                      <MessageSquare size={16} />
                      Comments
                    </ViewTab>
                  )}
                </ViewTabs>

                <ViewTabContent active={activeTab === 'ddl'}>
                  <ViewDDLContainer>
                    <ViewDDLHeader>
                      <div className="title">
                        <Code size={16} />
                        View Definition
                      </div>
                      <div className="actions">
                        <Button className="action" onClick={copyViewDDL}>
                          <Copy size={16} />
                          Copy
                        </Button>
                        <Button className="action" onClick={formatViewDDL}>
                          <AlignLeft size={16} />
                          Format
                        </Button>
                        <Button className="action" onClick={downloadViewDDL}>
                          <Download size={16} />
                          Download
                        </Button>
                      </div>
                    </ViewDDLHeader>
                    <ViewDDLContent>
                      <textarea
                        value={viewData.data.ddl}
                        readOnly
                        style={{ height: 'auto', minHeight: '300px' }}
                      />
                    </ViewDDLContent>
                  </ViewDDLContainer>
                </ViewTabContent>

                <ViewTabContent active={activeTab === 'columns'}>
                  {viewData.data.columns?.length > 0 ? (
                    <ColumnsTable>
                      <table>
                        <thead>
                          <tr>
                            <th>Position</th>
                            <th>Column Name</th>
                            <th>Data Type</th>
                            <th>Nullable</th>
                            <th>Comments</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewData.data.columns.map((col, index) => (
                            <tr key={index}>
                              <td>{col.position}</td>
                              <td>{col.name}</td>
                              <td>{col.type}</td>
                              <td>{col.nullable}</td>
                              <td>{col.comments || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </ColumnsTable>
                  ) : (
                    <NoData>No column information available</NoData>
                  )}
                </ViewTabContent>

                <ViewTabContent active={activeTab === 'dependencies'}>
                  {viewData.data.dependencies?.length > 0 ? (
                    <DependenciesList>
                      {viewData.data.dependencies.map((dep, index) => (
                        <DependencyItem key={index}>
                          {dep.name}
                          <span className="type">{dep.type}</span>
                        </DependencyItem>
                      ))}
                    </DependenciesList>
                  ) : (
                    <NoData>No dependencies found</NoData>
                  )}
                </ViewTabContent>

                {viewData.data.comments && (
                  <ViewTabContent active={activeTab === 'comments'}>
                    <div style={{
                      background: '#f8f9fa',
                      padding: '20px',
                      borderRadius: '8px',
                      borderLeft: '4px solid #6b7280',
                      lineHeight: '1.6'
                    }}>
                      <strong style={{ color: '#6b7280', fontSize: '1.1rem' }}>View Comments:</strong><br /><br />
                      {viewData.data.comments}
                    </div>
                  </ViewTabContent>
                )}
              </ResultSection>
            )}
              </div>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}
    </>
  );
};

export default ViewsCard;