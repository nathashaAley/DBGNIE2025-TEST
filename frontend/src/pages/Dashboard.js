import React, { useCallback, useMemo } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { LogOut, Database } from 'lucide-react';
import AuthService from '../services/auth';
import SuperAdminDashboard from '../components/SuperAdminDashboard';
import DBADashboard from '../components/DBADashboard';
import UserDashboard from '../components/UserDashboard';

const DashboardContainer = styled.div`
    min-height: 100vh;
    background: #f8fafc;
  `;

const Header = styled.header`
    background: white;
    border-bottom: 1px solid #e5e7eb;
    padding: 0 24px;
    height: 64px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  `;

const Logo = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;

    h1 {
      color: #1f2937;
      font-size: 20px;
      font-weight: 600;
      margin: 0;
      letter-spacing: -0.025em;
    }
  `;

const UserActions = styled.div`
    display: flex;
    align-items: center;
    gap: 16px;
  `;

const UserInfo = styled.div`
    text-align: right;

    .name {
      color: #1f2937;
      font-weight: 600;
      font-size: 14px;
    }

    .role {
      color: #6b7280;
      font-size: 12px;
      text-transform: capitalize;
    }
  `;

const LogoutButton = styled.button`
    background: #f3f4f6;
    color: #374151;
    border: 1px solid #d1d5db;
    padding: 8px 16px;
    border-radius: 8px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    transition: all 0.2s;

    &:hover {
      background: #e5e7eb;
      border-color: #9ca3af;
    }
  `;

const Dashboard = () => {
  const navigate = useNavigate();
  const user = AuthService.getStoredUser();

  const handleLogout = useCallback(async () => {
    await AuthService.logout();
    navigate('/login');
  }, [navigate]);

  const renderDashboardContent = useCallback(() => {
    if (!user) return null;

    switch (user.role) {
      case 'admin':
        return <SuperAdminDashboard user={user} />;
      case 'dba':
        return <DBADashboard user={user} />;
      case 'user':
        return <UserDashboard user={user} />;
      default:
        return <UserDashboard user={user} />;
    }
  }, [user]);

  // Memoize the header visibility check to prevent recalculation on every render
  const shouldShowHeader = useMemo(() => user?.role !== 'dba' && user?.role !== 'user', [user?.role]);

  return (
    <DashboardContainer>
      {shouldShowHeader && (
        <Header>
          <Logo>
            <Database size={24} color="#3b82f6" />
            <h1>DB Monitoring Tool</h1>
          </Logo>

          <UserActions>
            {user && (
              <UserInfo>
                <div className="name">{user.first_name} {user.last_name}</div>
                <div className="role">
                  {user.role === 'admin' ? 'SuperAdmin' :
                   user.role === 'dba' ? 'Database Administrator' :
                   'Regular User'}
                </div>
              </UserInfo>
            )}
            <LogoutButton onClick={handleLogout}>
              <LogOut size={16} />
              Logout
            </LogoutButton>
          </UserActions>
        </Header>
      )}

      {renderDashboardContent()}
    </DashboardContainer>
  );
};

export default Dashboard;