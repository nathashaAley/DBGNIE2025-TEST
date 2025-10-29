import React, { useState, useEffect, useMemo, useRef } from 'react';
import styled from 'styled-components';
import { X, Search, Download, AlertCircle, CheckCircle, ChevronDown } from 'lucide-react';
import api from '../services/api';

// Styled Components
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
  max-width: 600px;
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
      width: 28px;
      height: 28px;
      color: #059669;
    }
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

const FormGroup = styled.div`
  margin-bottom: 24px;

  label {
    display: block;
    color: #374151;
    font-weight: 600;
    margin-bottom: 8px;
    font-size: 14px;
  }
`;

const SearchContainer = styled.div`
  position: relative;
`;

const SearchInput = styled.input`
  width: 100%;
  padding: 12px 16px 12px 40px;
  border: 2px solid #e5e7eb;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.2s;

  &:focus {
    outline: none;
    border-color: #059669;
  }

  &::placeholder {
    color: #9ca3af;
  }
`;

const SearchIcon = styled.div`
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #6b7280;
`;

const DropdownContainer = styled.div`
  position: relative;
`;

const DropdownList = styled.div`
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  max-height: 200px;
  overflow-y: auto;
  z-index: 1001;
  margin-top: 4px;

  ${props => !props.show && 'display: none;'}
`;

const DropdownItem = styled.div`
  padding: 12px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-bottom: 1px solid #f3f4f6;

  &:hover {
    background: #f8fafc;
  }

  &:last-child {
    border-bottom: none;
  }

  .module-code {
    font-weight: 600;
    color: #374151;
    font-size: 14px;
  }

  .module-name {
    color: #6b7280;
    font-size: 12px;
    margin-top: 2px;
  }

  .module-status {
    color: ${props => props.status === 'I' ? '#059669' : '#dc2626'};
    font-size: 11px;
    font-weight: 500;
    margin-top: 2px;
  }
`;

const SelectedModule = styled.div`
  padding: 12px 16px;
  background: #f0f9ff;
  border: 2px solid #0ea5e9;
  border-radius: 8px;
  margin-top: 8px;

  .module-info {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .module-details {
    .module-code {
      font-weight: 600;
      color: #0c4a6e;
      font-size: 14px;
    }

    .module-name {
      color: #075985;
      font-size: 12px;
      margin-top: 2px;
    }
  }

  .clear-btn {
    background: none;
    border: none;
    color: #6b7280;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;

    &:hover {
      background: #e5e7eb;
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
  justify-content: center;
  width: 100%;

  &.primary {
    background: ${props => props.disabled ? '#9ca3af' : 'linear-gradient(135deg, #059669, #047857)'};
    color: white;

    &:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(5, 150, 105, 0.3);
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
    border-top-color: #059669;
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

const ModuleFileExport = ({ onClose, databaseId, databaseName }) => {
  const [modules, setModules] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModule, setSelectedModule] = useState(null);
  const [fileName, setFileName] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingModules, setLoadingModules] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [progressMessage, setProgressMessage] = useState('');
  const dropdownRef = useRef(null);

  // Fetch modules on component mount
  useEffect(() => {
    fetchModules();
  }, []);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const fetchModules = async () => {
    try {
      setLoadingModules(true);
      const response = await api.post('/api/auth/modules/fetch/', {
        database_id: databaseId
      });

      if (response.data.status === 'success') {
        setModules(response.data.data.modules);
      } else {
        showMessage(response.data.message || 'Failed to fetch modules', 'error');
      }
    } catch (error) {
      console.error('Error fetching modules:', error);
      const errorMessage = error.response?.data?.message || 'Failed to fetch modules. Please try again.';
      showMessage(errorMessage, 'error');
    } finally {
      setLoadingModules(false);
    }
  };

  // Filter modules based on search term (case insensitive)
  const filteredModules = useMemo(() => {
    if (!searchTerm.trim()) return modules;

    const term = searchTerm.toLowerCase();
    return modules.filter(module =>
      module.Module.toLowerCase().includes(term) ||
      module['Module Name'].toLowerCase().includes(term)
    );
  }, [modules, searchTerm]);

  const showMessage = (text, type) => {
    setMessage({ text, type });
    if (type === 'success') {
      setTimeout(() => setMessage({ text: '', type: '' }), 5000);
    }
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowDropdown(value.trim().length > 0);
  };

  const handleModuleSelect = (module) => {
    setSelectedModule(module);
    setSearchTerm(module.Module);
    setShowDropdown(false);
  };

  const clearSelection = () => {
    setSelectedModule(null);
    setSearchTerm('');
    setFileName('');
    setShowDropdown(false);
    setProgressMessage('');
  };

  const handleFetchFile = async () => {
    if (!selectedModule) {
      showMessage('Please select a module first', 'error');
      return;
    }

    if (!fileName.trim()) {
      showMessage('Please enter a filename to search for', 'error');
      return;
    }

    setLoading(true);
    setMessage({ text: '', type: '' });
    setProgressMessage('Connecting to database server...');

    try {
      // Simulate progress updates based on selected module
      const moduleTop = `$${selectedModule.Module}_TOP`;
      setTimeout(() => setProgressMessage('Establishing SSH connection...'), 1000);
      setTimeout(() => setProgressMessage(`Searching in ${moduleTop} directory...`), 2000);
      setTimeout(() => setProgressMessage(`Scanning ${moduleTop} for "${fileName.trim()}"...`), 3000);
      setTimeout(() => setProgressMessage('Locating file and reading content...'), 4000);
      setTimeout(() => setProgressMessage('Preparing file for download...'), 5000);

      const response = await api.post('/api/auth/modules/fetch-file/', {
        module: selectedModule.Module,
        moduleName: selectedModule['Module Name'],
        fileName: fileName.trim(),
        database_id: databaseId
      }, {
        responseType: 'blob',
        timeout: 0  // Remove timeout
      });

      setProgressMessage('Download complete!');

      // Check if response is an error JSON wrapped in a blob
      const blob = new Blob([response.data]);

      // First, try to read the blob as text to check if it's an error JSON
      const text = await blob.text();
      try {
        const jsonData = JSON.parse(text);
        // If it's parseable JSON and has error status, show error message
        if (jsonData.status === 'error' || jsonData.error) {
          showMessage(jsonData.message || jsonData.error || 'File not found', 'error');
          setLoading(false);
          setProgressMessage('');
          return;
        }
      } catch (e) {
        // Not JSON, it's a valid file - continue with download
      }

      // Handle file download for valid files
      const downloadBlob = new Blob([text]);
      const url = window.URL.createObjectURL(downloadBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName.trim();
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      showMessage(`File "${fileName.trim()}" downloaded successfully!`, 'success');
    } catch (error) {
      console.error('Error fetching file:', error);

      // Handle blob error response
      if (error.response?.data instanceof Blob) {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const errorData = JSON.parse(reader.result);
            showMessage(errorData.message || 'Failed to fetch file', 'error');
          } catch {
            showMessage('Failed to fetch file. Please try again.', 'error');
          }
        };
        reader.readAsText(error.response.data);
      } else {
        const errorMessage = error.response?.data?.message || 'Failed to fetch file. Please try again.';
        showMessage(errorMessage, 'error');
      }
    } finally {
      setLoading(false);
      setProgressMessage('');
    }
  };

  if (loadingModules) {
    return (
      <ModalOverlay onClick={onClose}>
        <ModalContent onClick={e => e.stopPropagation()} style={{
          maxWidth: '600px',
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
                background: 'linear-gradient(135deg, #059669, #047857)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 6px 15px rgba(5, 150, 105, 0.25)'
              }}>
                <Download size={20} />
              </div>
              <div>
                <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                  Module File Export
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
          <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <LoadingSpinner>
                <div className="spinner"></div>
                <p>Loading available modules...</p>
              </LoadingSpinner>
            </div>
          </ModalBody>
        </ModalContent>
      </ModalOverlay>
    );
  }

  return (
    <ModalOverlay onClick={onClose}>
      <ModalContent onClick={e => e.stopPropagation()} style={{
        maxWidth: '600px',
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
              background: 'linear-gradient(135deg, #059669, #047857)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              boxShadow: '0 6px 15px rgba(5, 150, 105, 0.25)'
            }}>
              <Download size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                Module File Export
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

        <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {message.text && (
            <Message className={message.type}>
              {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              {message.text}
            </Message>
          )}


          <FormGroup>
            <label>Module / Module Name</label>
            <SearchContainer>
              <DropdownContainer ref={dropdownRef}>
                <SearchIcon>
                  <Search size={16} />
                </SearchIcon>
                <SearchInput
                  type="text"
                  value={searchTerm}
                  onChange={handleSearchChange}
                  onFocus={() => setShowDropdown(searchTerm.trim().length > 0)}
                  placeholder="Search for a module (e.g., AP, AR, GL)..."
                  autoComplete="off"
                />

                <DropdownList show={showDropdown && searchTerm.trim() && filteredModules.length > 0}>
                  {filteredModules.map((module, index) => (
                    <DropdownItem
                      key={index}
                      onClick={() => handleModuleSelect(module)}
                      status={module.Status}
                    >
                      <div className="module-code">{module.Module}</div>
                      <div className="module-name">{module['Module Name']}</div>
                      <div className="module-status">
                        Status: {module.Status === 'I' ? 'Installed' : 'Not Installed'}
                      </div>
                    </DropdownItem>
                  ))}
                </DropdownList>
              </DropdownContainer>
            </SearchContainer>

            {selectedModule && (
              <SelectedModule>
                <div className="module-info">
                  <div className="module-details">
                    <div className="module-code">{selectedModule.Module}</div>
                    <div className="module-name">{selectedModule['Module Name']}</div>
                  </div>
                  <button className="clear-btn" onClick={clearSelection}>
                    <X size={16} />
                  </button>
                </div>
              </SelectedModule>
            )}
          </FormGroup>

          {selectedModule && (
            <FormGroup>
              <label>File Name</label>
              <SearchInput
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Enter the file name to search for (e.g., adpllpll.txt)..."
                autoComplete="off"
              />
            </FormGroup>
          )}

          <Button
            className="primary"
            onClick={handleFetchFile}
            disabled={loading || !selectedModule}
          >
            {loading ? (
              <>
                <div style={{
                  width: '16px',
                  height: '16px',
                  border: '2px solid transparent',
                  borderTop: '2px solid white',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
                Fetching File...
              </>
            ) : (
              <>
                <Download size={16} />
                Fetch File
              </>
            )}
          </Button>

          {progressMessage && (
            <div style={{
              marginTop: '12px',
              textAlign: 'center',
              color: '#6b7280',
              fontSize: '14px',
              fontWeight: '500'
            }}>
              {progressMessage}
            </div>
          )}
          </div>
        </ModalBody>
      </ModalContent>
    </ModalOverlay>
  );
};

export default ModuleFileExport;