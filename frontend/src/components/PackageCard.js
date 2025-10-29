import React, { useState, useCallback, useEffect, useRef } from 'react';
import styled from 'styled-components';
import { Package, Download, FileText, Code, X, AlertCircle, CheckCircle, Search } from 'lucide-react';
import api from '../services/api';

// Styled Components
const CardContainer = styled.div`
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  border-radius: 16px;
  padding: 24px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(245, 158, 11, 0.3);
  position: relative;
  z-index: 1;
  pointer-events: auto;
  user-select: none;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 25px rgba(245, 158, 11, 0.4);
  }

  &:active {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(245, 158, 11, 0.5);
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
  max-width: 900px;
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
      color: #3b82f6;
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
      border-color: #f59e0b;
    }
  }
`;

const CheckboxGroup = styled.div`
  display: flex;
  gap: 16px;
  margin-bottom: 20px;

  label {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;

    input {
      width: auto;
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
    background: ${props => props.disabled ? '#9ca3af' : 'linear-gradient(135deg, #f59e0b, #d97706)'};
    color: white;

    &:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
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
    border-top-color: #f59e0b;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

const ResultSection = styled.div`
  margin-top: 24px;
  padding-top: 20px;
`;

const ComponentCard = styled.div`
  background: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  margin-bottom: 16px;
  overflow: hidden;
  position: relative;

  /* Add a subtle shadow when content is scrollable */
  &:has(pre:hover) {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }
`;

const ComponentHeader = styled.div`
  padding: 16px 20px;
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: white;
  display: flex;
  justify-content: space-between;
  align-items: center;

  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
  }

  .badge {
    background: rgba(255, 255, 255, 0.2);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
  }
`;

const ComponentContent = styled.div`
  padding: 16px 20px;
  max-height: 500px;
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

  /* Firefox scrollbar */
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f1f5f9;

  pre {
    background: #1e293b;
    color: #e2e8f0;
    padding: 20px;
    border-radius: 12px;
    font-size: 12px;
    line-height: 1.4;
    overflow-x: auto;
    white-space: pre;
    font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', 'Courier New', monospace;
    max-height: 450px;
    overflow-y: auto;

    /* Enhanced scrollbar styling for code area */
    &::-webkit-scrollbar {
      width: 6px;
      height: 6px;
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

    /* Firefox scrollbar for code */
    scrollbar-width: thin;
    scrollbar-color: #6b7280 #374151;
  }
`;

const ComponentActions = styled.div`
  padding: 16px 20px;
  border-top: 1px solid #e5e7eb;
  display: flex;
  justify-content: flex-end;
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

const PackageCard = ({ onClose, databaseId, databaseName }) => {
  const [showModal, setShowModal] = useState(false);
  const [packageName, setPackageName] = useState('');
  const [selectedComponents, setSelectedComponents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [packageData, setPackageData] = useState(null);
  const [expandedComponents, setExpandedComponents] = useState(new Set());
  const modalBodyRef = useRef(null);

  useEffect(() => {
    console.log('🚀 PackageCard: Component mounted!');
    return () => {
      console.log('🔄 PackageCard: Component unmounting');
    };
  }, []);

  const handleCardClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('🎯 PackageCard: Card clicked!');
    console.log('🎯 Current showModal state:', showModal);

    // Add alert for immediate feedback
    alert('Package Card clicked! Check console for logs.');

    setShowModal(true);
    console.log('🎯 Modal should be opening now...');
  };

  const openModal = useCallback(() => {
    console.log('PackageCard: Opening modal via openModal');
    setShowModal(true);
  }, []);

  const closeModal = useCallback(() => {
    console.log('PackageCard: Closing modal');
    setShowModal(false);
    resetForm();
  }, []);

  const resetForm = () => {
    setPackageName('');
    setSelectedComponents([]);
    setMessage({ text: '', type: '' });
    setPackageData(null);
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    if (type === 'success') {
      setTimeout(() => setMessage({ text: '', type: '' }), 5000);
    }
  };

  const handleComponentChange = (component) => {
    setSelectedComponents(prev =>
      prev.includes(component)
        ? prev.filter(c => c !== component)
        : [...prev, component]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!packageName.trim()) {
      showMessage('Package name is required', 'error');
      return;
    }

    if (selectedComponents.length === 0) {
      showMessage('Please select at least one component', 'error');
      return;
    }

    setLoading(true);
    setMessage({ text: '', type: '' });

    try {
      const response = await api.post('/api/auth/packages/fetch/', {
        packageName: packageName.trim(),
        components: selectedComponents,
        database_id: databaseId
      });

      if (response.data.status === 'success') {
        setPackageData(response.data);
        showMessage(response.data.message, 'success');

        // Auto-scroll to results after a short delay
        setTimeout(() => {
          if (modalBodyRef.current) {
            const resultsSection = modalBodyRef.current.querySelector('[data-results-section]');
            if (resultsSection) {
              resultsSection.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
                inline: 'nearest'
              });
            }
          }
        }, 500);
      } else {
        showMessage(response.data.message || 'Failed to fetch package', 'error');
      }
    } catch (error) {
      console.error('Error fetching package:', error);
      const errorMessage = error.response?.data?.message || 'Failed to fetch package. Please try again.';
      showMessage(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const downloadComponent = async (componentType, componentTitle) => {
    if (!packageData) return;

    const componentData = packageData.data[componentType === 'spec' ? 'specification' : 'body'];
    if (!componentData) {
      showMessage(`${componentTitle} component not available`, 'error');
      return;
    }

    try {
      const response = await api.post('/api/auth/packages/download/', {
        packageName: packageData.packageName,
        componentType: componentType,
        content: componentData.content,
        database_id: databaseId
      });

      if (response.data.status === 'success') {
        // Create client-side download
        const fileContent = `-- =====================================================
-- Package: ${packageData.packageName}
-- Component: ${componentTitle}
-- Instance: ${packageData.instance}
-- Generated: ${new Date().toLocaleString()}
-- Lines: ${componentData.lines}
-- =====================================================

${componentData.content}

-- End of ${componentTitle} Component
-- =====================================================`;

        const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${packageData.packageName}_${componentType.toUpperCase()}.sql`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showMessage(`${componentTitle} downloaded successfully!`, 'success');
      } else {
        showMessage(response.data.message || 'Download failed', 'error');
      }
    } catch (error) {
      console.error('Download error:', error);
      showMessage('Download failed. Please try again.', 'error');
    }
  };

  const toggleComponentExpansion = (key) => {
    const newExpanded = new Set(expandedComponents);
    if (newExpanded.has(key)) {
      newExpanded.delete(key);
    } else {
      newExpanded.add(key);
    }
    setExpandedComponents(newExpanded);
  };

  const scrollToResults = () => {
    if (modalBodyRef.current) {
      const resultsSection = modalBodyRef.current.querySelector('[data-results-section]');
      if (resultsSection) {
        resultsSection.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
          inline: 'nearest'
        });
      }
    }
  };

  const renderComponent = (key, title, icon) => {
    const componentData = packageData.data[key];
    if (!componentData) return null;

    const isExpanded = expandedComponents.has(key);
    const isLongContent = componentData.lines > 50;

    return (
      <ComponentCard key={key}>
        <ComponentHeader>
          <div className="title">
            {icon}
            Package {title}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="badge">
              {componentData.lines} lines
            </div>
            <button
              onClick={() => toggleComponentExpansion(key)}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 10px',
                color: 'white',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '600',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
              }}
              onMouseEnter={(e) => {
                e.target.style.background = 'rgba(255, 255, 255, 0.3)';
                e.target.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'rgba(255, 255, 255, 0.2)';
                e.target.style.transform = 'translateY(0)';
              }}
            >
              {isExpanded ? '▼ Collapse' : '▶ Expand'}
            </button>
          </div>
        </ComponentHeader>
        {isExpanded && (
          <ComponentContent>
            <pre>{componentData.content}</pre>
          </ComponentContent>
        )}
        <ComponentActions>
          <Button
            className="primary"
            onClick={() => downloadComponent(key === 'specification' ? 'spec' : 'body', title)}
          >
            <Download size={16} />
            Download {title}
          </Button>
          {!isExpanded && (
            <Button
              className="secondary"
              onClick={() => toggleComponentExpansion(key)}
              style={{ marginLeft: '8px' }}
            >
              <FileText size={14} />
              View Code
            </Button>
          )}
        </ComponentActions>
      </ComponentCard>
    );
  };

  console.log('🔄 PackageCard: Rendering, showModal =', showModal, 'onClose =', !!onClose);

  // If onClose is provided, render the modern modal version
  if (onClose) {
    return (
      <ModalOverlay onClick={onClose}>
        <ModalContent onClick={e => e.stopPropagation()} style={{
          maxWidth: '800px',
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
                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 6px 15px rgba(245, 158, 11, 0.25)'
              }}>
                <Package size={20} />
              </div>
              <div>
                <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                  PL/SQL Package Fetcher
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

          <ModalBody ref={modalBodyRef} style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
            <div style={{ padding: '32px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>

        {message.text && (
          <div style={{
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            ...(message.type === 'success' ? {
              background: '#d1fae5',
              color: '#065f46',
              border: '1px solid #a7f3d0'
            } : {
              background: '#fee2e2',
              color: '#991b1b',
              border: '1px solid #fecaca'
            })
          }}>
            {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
            {message.text}
          </div>
        )}

        {loading ? (
          <LoadingSpinner>
            <div className="spinner"></div>
            <p>Fetching package from database...</p>
          </LoadingSpinner>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '32px' }}>
              <label style={{
                display: 'block',
                fontSize: '16px',
                fontWeight: '700',
                color: '#111827',
                marginBottom: '12px',
                letterSpacing: '-0.01em'
              }}>
                Package Name
              </label>
              <input
                type="text"
                id="packageName"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="Enter package name (e.g., PKG_EXAMPLE)"
                style={{
                  width: '100%',
                  padding: '14px 18px',
                  fontSize: '15px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '12px',
                  outline: 'none',
                  transition: 'all 0.2s ease',
                  background: '#ffffff',
                  fontWeight: '500',
                  color: '#1f2937'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#f59e0b';
                  e.target.style.boxShadow = '0 0 0 3px rgba(245, 158, 11, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              />
            </div>

            <div style={{ marginBottom: '32px' }}>
              <label style={{
                display: 'block',
                fontSize: '16px',
                fontWeight: '700',
                color: '#111827',
                marginBottom: '16px',
                letterSpacing: '-0.01em'
              }}>
                Components to Fetch
              </label>
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={selectedComponents.includes('spec')}
                    onChange={() => handleComponentChange('spec')}
                    style={{
                      width: '18px',
                      height: '18px',
                      accentColor: '#f59e0b',
                      cursor: 'pointer'
                    }}
                  />
                  <span style={{ fontSize: '15px', fontWeight: '600', color: '#374151' }}>
                    Package Specification
                  </span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={selectedComponents.includes('body')}
                    onChange={() => handleComponentChange('body')}
                    style={{
                      width: '18px',
                      height: '18px',
                      accentColor: '#f59e0b',
                      cursor: 'pointer'
                    }}
                  />
                  <span style={{ fontSize: '15px', fontWeight: '600', color: '#374151' }}>
                    Package Body
                  </span>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '12px 24px',
                  background: loading ? '#9ca3af' : 'linear-gradient(135deg, #f59e0b, #d97706)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.3s ease',
                  letterSpacing: '-0.01em',
                  boxShadow: loading ? 'none' : '0 4px 12px rgba(245, 158, 11, 0.25)'
                }}
                onMouseEnter={(e) => {
                  if (!loading) {
                    e.target.style.transform = 'translateY(-2px)';
                    e.target.style.boxShadow = '0 6px 18px rgba(245, 158, 11, 0.35)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!loading) {
                    e.target.style.transform = 'translateY(0)';
                    e.target.style.boxShadow = '0 4px 12px rgba(245, 158, 11, 0.25)';
                  }
                }}
              >
                <Search size={16} />
                {loading ? 'Fetching...' : 'Fetch Package'}
              </button>
            </div>

          </form>
        )}

        {packageData && packageData.data && (
          <ResultSection data-results-section>
            {packageData.data.specification && renderComponent('specification', 'Specification', <FileText size={16} />)}
            {packageData.data.body && renderComponent('body', 'Body', <Code size={16} />)}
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
      <CardContainer
        onClick={handleCardClick}
        style={{
          position: 'relative',
          zIndex: 1,
          pointerEvents: 'auto'
        }}
      >
        <CardIcon>
          <Package size={24} />
        </CardIcon>
        <CardTitle>PL/SQL Packages</CardTitle>
        <CardDescription>
          Fetch and download PL/SQL package specifications and bodies from your Oracle database
        </CardDescription>
      </CardContainer>

      {showModal && (
        <ModalOverlay onClick={closeModal}>
          <ModalContent onClick={e => e.stopPropagation()} style={{
            maxWidth: '800px',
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
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(245, 158, 11, 0.25)'
                }}>
                  <Package size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    PL/SQL Package Fetcher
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

            <ModalBody ref={modalBodyRef} style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
              <div style={{ padding: '32px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
            {message.text && (
              <Message className={message.type}>
                {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                {message.text}
              </Message>
            )}

            {loading ? (
              <LoadingSpinner>
                <div className="spinner"></div>
                <p>Fetching package from database...</p>
              </LoadingSpinner>
            ) : (
              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '32px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '16px',
                    fontWeight: '700',
                    color: '#111827',
                    marginBottom: '12px',
                    letterSpacing: '-0.01em'
                  }}>
                    Package Name
                  </label>
                  <input
                    type="text"
                    id="packageName"
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    placeholder="Enter package name (e.g., PKG_EXAMPLE)"
                    style={{
                      width: '100%',
                      padding: '14px 18px',
                      fontSize: '15px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '12px',
                      outline: 'none',
                      transition: 'all 0.2s ease',
                      background: '#ffffff',
                      fontWeight: '500',
                      color: '#1f2937'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#667eea';
                      e.target.style.boxShadow = '0 0 0 3px rgba(102, 126, 234, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e5e7eb';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>

                <div style={{ marginBottom: '32px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '16px',
                    fontWeight: '700',
                    color: '#111827',
                    marginBottom: '16px',
                    letterSpacing: '-0.01em'
                  }}>
                    Components to Fetch
                  </label>
                  <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selectedComponents.includes('spec')}
                        onChange={() => handleComponentChange('spec')}
                        style={{
                          width: '18px',
                          height: '18px',
                          accentColor: '#667eea',
                          cursor: 'pointer'
                        }}
                      />
                      <span style={{ fontSize: '15px', fontWeight: '600', color: '#374151' }}>
                        Package Specification
                      </span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selectedComponents.includes('body')}
                        onChange={() => handleComponentChange('body')}
                        style={{
                          width: '18px',
                          height: '18px',
                          accentColor: '#667eea',
                          cursor: 'pointer'
                        }}
                      />
                      <span style={{ fontSize: '15px', fontWeight: '600', color: '#374151' }}>
                        Package Body
                      </span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    width: '100%',
                    padding: '16px 24px',
                    background: loading ? '#9ca3af' : 'linear-gradient(135deg, #f59e0b, #d97706)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '12px',
                    fontSize: '16px',
                    fontWeight: '700',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    transition: 'all 0.3s ease',
                    letterSpacing: '-0.01em',
                    boxShadow: loading ? 'none' : '0 6px 20px rgba(245, 158, 11, 0.3)'
                  }}
                  onMouseEnter={(e) => {
                    if (!loading) {
                      e.target.style.transform = 'translateY(-2px)';
                      e.target.style.boxShadow = '0 8px 25px rgba(245, 158, 11, 0.4)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!loading) {
                      e.target.style.transform = 'translateY(0)';
                      e.target.style.boxShadow = '0 6px 20px rgba(245, 158, 11, 0.3)';
                    }
                  }}
                >
                  <Search size={18} />
                  {loading ? 'Fetching Package...' : 'Fetch Package'}
                </button>

              </form>
            )}

            {packageData && packageData.data && (
              <ResultSection data-results-section>
                {packageData.data.specification && renderComponent('specification', 'Specification', <FileText size={16} />)}
                {packageData.data.body && renderComponent('body', 'Body', <Code size={16} />)}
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

export default PackageCard;