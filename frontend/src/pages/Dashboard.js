import React, { useCallback } from 'react';
import styled from 'styled-components';
import AuthService from '../services/auth';
import SuperAdminDashboard from '../components/SuperAdminDashboard';
import DBADashboard from '../components/DBADashboard';
import UserDashboard from '../components/UserDashboard';

const DashboardContainer = styled.div`
    min-height: 100vh;
    background: #f8fafc;
  `;

const Dashboard = () => {
  const user = AuthService.getStoredUser();

  const renderDashboardContent = useCallback(() => {
    if (!user) return null;

    switch (user.role) {
      case 'admin':
      case 'superadmin':
        return <SuperAdminDashboard user={user} />;
      case 'dba':
        return <DBADashboard user={user} />;
      case 'user':
        return <UserDashboard user={user} />;
      default:
        return <UserDashboard user={user} />;
    }
  }, [user]);

  return (
    <DashboardContainer>
      {renderDashboardContent()}
    </DashboardContainer>
  );
};

export default Dashboard;