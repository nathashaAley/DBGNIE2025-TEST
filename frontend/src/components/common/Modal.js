import React from 'react';
import { X, RotateCw } from 'lucide-react';
import { ModalOverlay, ModalContent, ModalHeader, ModalBody, RefreshButton, CloseButton } from '../../styles/SharedComponents';

const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  icon: Icon, 
  children, 
  onRefresh, 
  loading = false 
}) => {
  if (!isOpen) return null;

  const handleEscape = (e) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  React.useEffect(() => {
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  return (
    <ModalOverlay onClick={(e) => e.target === e.currentTarget && onClose()}>
      <ModalContent>
        <ModalHeader>
          <h2>
            {Icon && (
              <div className="icon">
                <Icon size={20} />
              </div>
            )}
            {title}
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            {onRefresh && (
              <RefreshButton onClick={onRefresh} disabled={loading}>
                <RotateCw size={16} style={{ 
                  animation: loading ? 'spin 1s linear infinite' : 'none' 
                }} />
              </RefreshButton>
            )}
            <CloseButton onClick={onClose}>
              <X size={16} />
            </CloseButton>
          </div>
        </ModalHeader>
        <ModalBody>
          {children}
        </ModalBody>
      </ModalContent>
    </ModalOverlay>
  );
};

export default Modal;