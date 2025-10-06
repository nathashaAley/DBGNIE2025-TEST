import styled from 'styled-components';

export const DashboardContainer = styled.div`
  min-height: 100vh;
  background: #f8fafc;
`;

export const Header = styled.header`
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  padding: 20px 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: sticky;
  top: 0;
  z-index: 1000;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
`;

export const Logo = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;

  .icon {
    width: 40px;
    height: 40px;
    background: linear-gradient(135deg, #3b82f6, #1d4ed8);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);
  }

  .brand {
    .name {
      color: #0f172a;
      font-size: 24px;
      font-weight: 800;
      margin: 0;
      line-height: 1;
      letter-spacing: -0.025em;
    }

    .tagline {
      color: #64748b;
      font-size: 14px;
      margin: 2px 0 0 0;
      font-weight: 500;
    }
  }
`;

export const NavigationSection = styled.div`
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  padding: 0 32px;
`;

export const Navigation = styled.nav`
  display: flex;
  align-items: center;
  gap: 0;
  max-width: 1400px;
  margin: 0 auto;

  .nav-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 18px 24px;
    color: #64748b;
    text-decoration: none;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    border-bottom: 3px solid transparent;
    position: relative;

    &:hover {
      color: #334155;
      background: #f8fafc;
    }

    &.active {
      color: #3b82f6;
      border-bottom-color: #3b82f6;
      background: linear-gradient(135deg, #eff6ff, #f0f9ff);
    }
  }
`;

export const TabContainer = styled.div`
  display: flex;
  border-bottom: 1px solid #e5e7eb;
  margin-bottom: 24px;
  background: white;
  border-radius: 12px;
  padding: 8px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #f1f5f9;
`;

export const TabButton = styled.button`
  background: ${props => props.active ? '#3b82f6' : 'transparent'};
  color: ${props => props.active ? 'white' : '#6b7280'};
  border: none;
  padding: 12px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
  border-bottom: ${props => props.active ? '2px solid #3b82f6' : '2px solid transparent'};
  margin-left: ${props => props.marginLeft || '0'};

  &:hover {
    background: ${props => props.active ? '#3b82f6' : '#f8fafc'};
    color: ${props => props.active ? 'white' : '#374151'};
  }
`;

export const ContentCard = styled.div`
  background: white;
  border-radius: 12px;
  padding: 32px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e5e7eb;
  margin-bottom: ${props => props.marginBottom || '0'};
`;

export const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;

  h2 {
    color: #1f2937;
    font-size: 24px;
    font-weight: 600;
    margin: 0;
  }
`;

export const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: ${props => props.marginBottom || '24px'};
`;

export const StatCard = styled.div`
  background: #f8fafc;
  padding: 20px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  text-align: ${props => props.textAlign || 'left'};
  cursor: ${props => props.clickable ? 'pointer' : 'default'};
  transition: all 0.2s ease;

  ${props => props.clickable && `
    &:hover {
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
      transform: translateY(-1px);
    }
  `}

  .icon {
    width: 32px;
    height: 32px;
    margin: ${props => props.textAlign === 'center' ? '0 auto 12px' : '0 0 12px 0'};
    color: #6b7280;
  }

  h3 {
    color: #374151;
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 8px;
  }

  p {
    color: #6b7280;
    font-size: 14px;
    margin: 0 0 12px 0;
  }

  button {
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 14px;
    cursor: pointer;
    border: none;
    transition: all 0.2s ease;

    &:hover {
      opacity: 0.9;
    }
  }
`;

export const InfoCard = styled.div`
  background: ${props => props.background || '#dbeafe'};
  border: 1px solid ${props => props.borderColor || '#3b82f6'};
  border-radius: 8px;
  padding: 16px;
  color: ${props => props.color || '#1e40af'};
  margin-top: ${props => props.marginTop || '0'};
`;

export const ModalOverlay = styled.div`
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
`;

export const ModalContent = styled.div`
  background: white;
  border-radius: 12px;
  max-width: 90vw;
  max-height: 90vh;
  overflow: hidden;
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.25);
`;

export const ModalHeader = styled.div`
  padding: 24px 32px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;

  h2 {
    display: flex;
    align-items: center;
    gap: 12px;
    color: #1f2937;
    font-size: 20px;
    font-weight: 600;
    margin: 0;

    .icon {
      width: 24px;
      height: 24px;
      color: #3b82f6;
    }
  }
`;

export const ModalBody = styled.div`
  padding: 24px 32px;
  max-height: 60vh;
  overflow-y: auto;
`;

export const RefreshButton = styled.button`
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;

  &:hover {
    background: #e5e7eb;
    border-color: #9ca3af;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }
`;

export const CloseButton = styled.button`
  background: #f3f4f6;
  color: #6b7280;
  border: 1px solid #d1d5db;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;

  &:hover {
    background: #e5e7eb;
    border-color: #9ca3af;
    color: #374151;
  }
`;