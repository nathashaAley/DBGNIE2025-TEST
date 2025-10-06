import React, { useState } from 'react';
import styled from 'styled-components';
import { X, Server, Database, Activity, FileText, Wifi, Globe } from 'lucide-react';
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
  backdrop-filter: blur(4px);
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 16px;
  width: 90%;
  max-width: 700px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px 24px 16px 24px;
  border-bottom: 1px solid #e5e7eb;
  flex-shrink: 0;
`;

const ModalBody = styled.div`
  padding: 24px;
  overflow-y: auto;
  flex: 1;
`;

const ServicesGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
  margin-top: 16px;
`;

const ServiceCard = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: #f8fafc;
  border: 2px solid #e2e8f0;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  text-align: left;
  width: 100%;

  &:hover {
    background: #f1f5f9;
    border-color: #3b82f6;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.15);
  }

  .icon {
    width: 40px;
    height: 40px;
    background: linear-gradient(135deg, #3b82f6, #1d4ed8);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    flex-shrink: 0;
  }

  .content {
    .title {
      font-weight: 600;
      color: #1f2937;
      margin: 0 0 4px 0;
      font-size: 14px;
    }

    .description {
      color: #6b7280;
      margin: 0;
      font-size: 12px;
    }
  }
`;

const CloseButton = styled.button`
  background: #f3f4f6;
  border: none;
  border-radius: 8px;
  padding: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;

  &:hover {
    background: #e5e7eb;
  }
`;

const services = [
  {
    id: 'forms',
    name: 'Forms Server Listener',
    description: 'Oracle Forms listener service',
    icon: FileText
  },
  {
    id: 'ebs',
    name: 'EBS Application',
    description: 'E-Business Suite application',
    icon: Server
  },
  {
    id: 'database',
    name: 'Database',
    description: 'Oracle database service',
    icon: Database
  },
  {
    id: 'concurrent_manager',
    name: 'Concurrent Manager',
    description: 'EBS concurrent processing',
    icon: Activity
  },
  {
    id: 'gsm',
    name: 'GSM Services',
    description: 'Generic Service Management',
    icon: Wifi
  },
  {
    id: 'http_server',
    name: 'HTTP Server',
    description: 'Web server service',
    icon: Globe
  },
  {
    id: 'http_server_process_manager',
    name: 'HTTP Server Process Manager',
    description: 'Apache process manager',
    icon: Server
  }
];

const BounceRequestsModal = ({ onClose, connectedDatabases, databases }) => {
  const [loading, setLoading] = useState(false);

  const handleServiceRequest = async (service) => {
    setLoading(true);
    try {
      // Get the connected database ID
      const connectedDatabaseId = connectedDatabases.size > 0 ?
        Array.from(connectedDatabases)[0] : null;

      if (!connectedDatabaseId) {
        alert('Please connect to a database first before submitting a bounce request.');
        setLoading(false);
        return;
      }

      // Find the database details
      const connectedDatabase = databases.find(db => db.id === connectedDatabaseId);

      const response = await api.post('/api/auth/requests/', {
        request_type: service.id, // Use the service ID as the request type
        service_type: service.id,
        service_name: service.name,
        description: `Request to restart ${service.name}`,
        database_id: connectedDatabaseId,
        database_name: connectedDatabase?.db_name || 'Unknown'
      });

      if (response.data.status === 'success') {
        alert(`Request to restart ${service.name} has been submitted successfully!`);
        onClose();
      } else {
        alert(response.data.message || 'Failed to submit request');
      }
    } catch (error) {
      console.error('Error submitting bounce request:', error);
      const errorMessage = error.response?.data?.message || 'Failed to submit request. Please try again.';
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal onClick={onClose}>
      <ModalContent onClick={e => e.stopPropagation()}>
        <ModalHeader>
          <h2 style={{ margin: 0, color: '#1f2937' }}>Restart Services</h2>
          <CloseButton onClick={onClose}>
            <X size={20} />
          </CloseButton>
        </ModalHeader>

        <ModalBody>
          <p style={{ color: '#6b7280', margin: '0 0 16px 0' }}>
            Select a service to request a restart. Your request will be sent to the administrators for approval.
          </p>

          <ServicesGrid>
            {services.map((service) => {
              const IconComponent = service.icon;
              return (
                <ServiceCard
                  key={service.id}
                  onClick={() => handleServiceRequest(service)}
                  disabled={loading}
                >
                  <div className="icon">
                    <IconComponent size={20} />
                  </div>
                  <div className="content">
                    <p className="title">{service.name}</p>
                    <p className="description">{service.description}</p>
                  </div>
                </ServiceCard>
              );
            })}
          </ServicesGrid>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default BounceRequestsModal;