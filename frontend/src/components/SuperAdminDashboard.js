import React, { useState, useEffect, useRef } from 'react';
import styled from 'styled-components';
import { Database, Users, AlertTriangle, Plus, Home, BarChart3, List, Trash2, X, Edit, LogOut, ChevronDown } from 'lucide-react';
import api from '../services/api';
import gbLogo from '../assets/GBlogo.png';
import ConcurrentSessionIndicator from './ConcurrentSessionIndicator';

const DashboardContainer = styled.div`
  min-height: 100vh;
  background: #f8fafc;
`;

const Header = styled.div`
  background: #ffffff;
  background-color: #ffffff;
  padding: 8px 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  border-bottom: 1px solid #e5e7eb;
`;

const Logo = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  .logo-image {
    height: 60px;
    width: auto;
    object-fit: contain;
  }

  .brand {
    .name {
      font-size: 16px;
      font-weight: 700;
      color: #1f2937;
      margin: 0;
      letter-spacing: -0.5px;
    }

    .tagline {
      font-size: 11px;
      color: #6b7280;
      margin: 4px 0 0 0;
      font-weight: 500;
    }
  }
`;

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;

const UserMenuContainer = styled.div`
  position: relative;
`;

const UserMenuButton = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 8px 16px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: #dc2626;
    box-shadow: 0 2px 8px rgba(220, 38, 38, 0.1);
  }

  .avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: linear-gradient(135deg, #dc2626, #b91c1c);
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-weight: 600;
    font-size: 14px;
  }

  .user-info {
    text-align: left;

    .name {
      font-weight: 600;
      color: #1f2937;
      font-size: 14px;
      margin: 0;
    }

    .role {
      font-size: 12px;
      color: #6b7280;
      margin: 2px 0 0 0;
    }
  }

  .chevron {
    color: #9ca3af;
    transition: transform 0.2s;
  }
`;

const UserDropdown = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  border: 1px solid #e5e7eb;
  min-width: 180px;
  z-index: 1001;
  overflow: hidden;

  .dropdown-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    font-size: 14px;
    color: #374151;
    cursor: pointer;
    transition: all 0.2s ease;
    border: none;
    background: none;
    width: 100%;
    text-align: left;

    &:hover {
      background: #f3f4f6;
    }

    &.logout {
      color: #ef4444;

      &:hover {
        background: #fef2f2;
      }
    }

    .icon {
      width: 18px;
      height: 18px;
    }
  }
`;

const NavigationBar = styled.div`
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  padding: 0 32px;
`;

const TabsContainer = styled.div`
  display: flex;
  gap: 4px;
`;

const Tab = styled.button`
  padding: 12px 24px;
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
  color: ${props => props.active ? '#dc2626' : '#6b7280'};
  border-bottom: 2px solid ${props => props.active ? '#dc2626' : 'transparent'};
  transition: all 0.2s;

  &:hover {
    color: #dc2626;
  }
`;

const DashboardContent = styled.div`
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 24px;
  margin-bottom: 32px;
`;

const StatCard = styled.div`
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: ${props => props.clickable ? 'pointer' : 'default'};
  transition: all 0.2s;
  
  ${props => props.clickable && `
    &:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
      border-color: ${props.color || '#dc2626'};
    }
  `}
  
  .icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: ${props => props.color || '#dc2626'};
    color: white;
  }
  
  .content {
    flex: 1;
    
    .title {
      color: #6b7280;
      font-size: 14px;
      font-weight: 500;
      margin: 0 0 4px 0;
    }
    
    .value {
      color: #1f2937;
      font-size: 24px;
      font-weight: 600;
      margin: 0;
    }
  }
`;

const FormsSection = styled.div`
  display: flex;
  gap: 12px;
  margin-bottom: 32px;
  align-items: start;
  
  @media (max-width: 1024px) {
    flex-direction: column;
  }
`;

const FormCard = styled.div`
  background: white;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e5e7eb;
  width: 420px;
  height: 500px;
  display: flex;
  flex-direction: column;
  
  h3 {
    color: #1f2937;
    font-size: 16px;
    font-weight: 600;
    margin: 0 0 12px 0;
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  overflow-y: auto;
  padding-right: 8px;
  
  &::-webkit-scrollbar {
    width: 6px;
  }
  
  &::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 3px;
  }
  
  &::-webkit-scrollbar-thumb {
    background: #c1c1c1;
    border-radius: 3px;
  }
  
  &::-webkit-scrollbar-thumb:hover {
    background: #a8a8a8;
  }
`;

const InputGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
`;

const Label = styled.label`
  color: #374151;
  font-size: 13px;
  font-weight: 500;
`;

const Input = styled.input`
  padding: 8px 10px;
  border: 1px solid ${props => props.error ? '#dc2626' : '#d1d5db'};
  border-radius: 6px;
  font-size: 13px;
  transition: border-color 0.2s;

  &:focus {
    outline: none;
    border-color: #dc2626;
    box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.1);
  }
`;

const Select = styled.select`
  padding: 8px 10px;
  border: 1px solid ${props => props.error ? '#dc2626' : '#d1d5db'};
  border-radius: 6px;
  font-size: 13px;
  background: white;
  transition: border-color 0.2s;

  &:focus {
    outline: none;
    border-color: #dc2626;
    box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.1);
  }
`;

const ErrorMessage = styled.div`
  color: #dc2626;
  font-size: 12px;
  margin-top: 4px;
  display: flex;
  align-items: center;
  gap: 4px;
`;

const GeneralError = styled.div`
  background: #fee2e2;
  color: #dc2626;
  padding: 12px;
  border-radius: 6px;
  font-size: 13px;
  margin-bottom: 16px;
  border: 1px solid #fca5a5;
  display: flex;
  align-items: flex-start;
  gap: 8px;

  svg {
    flex-shrink: 0;
    margin-top: 1px;
  }
`;

const Button = styled.button`
  background: #dc2626;
  color: white;
  border: none;
  padding: 10px 18px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 8px;
  
  &:hover {
    background: #b91c1c;
  }
  
  &:disabled {
    background: #9ca3af;
    cursor: not-allowed;
  }
`;

const MultiSelect = styled.div`
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 6px;
  min-height: 80px;
  max-height: 120px;
  overflow-y: auto;
  background: white;
  
  &:focus-within {
    border-color: #dc2626;
    box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.1);
  }
`;

const CheckboxItem = styled.label`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px;
  cursor: pointer;
  font-size: 13px;
  
  &:hover {
    background: #f3f4f6;
  }
  
  input[type="checkbox"] {
    margin: 0;
  }
`;

const DatabaseTable = styled.div`
  background: white;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e5e7eb;
  overflow: hidden;
`;

const TableHeader = styled.div`
  background: #f9fafb;
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
  display: grid;
  grid-template-columns: 1fr 1fr 120px 120px 150px 100px 100px;
  gap: 16px;
  font-weight: 600;
  color: #1f2937;
  font-size: 14px;
`;

const TableRow = styled.div`
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
  display: grid;
  grid-template-columns: 1fr 1fr 120px 120px 150px 100px 100px;
  gap: 16px;
  align-items: center;
  font-size: 14px;
  color: #374151;
  
  &:last-child {
    border-bottom: none;
  }
  
  &:hover {
    background: #f9fafb;
  }
`;

const LoadingSpinner = styled.div`
  display: flex;

  
  justify-content: center;
  align-items: center;
  padding: 40px;
  color: #6b7280;
`;

const ActionButton = styled.button`
  color: white;
  border: none;
  padding: 6px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  margin-right: 4px;
  
  &:hover {
    transform: scale(1.05);
  }
  
  &:disabled {
    background: #9ca3af;
    cursor: not-allowed;
    transform: none;
  }
`;

const EditButton = styled(ActionButton)`
  background: #059669;
  
  &:hover {
    background: #047857;
  }
`;

const DeleteButton = styled(ActionButton)`
  background: #dc2626;
  
  &:hover {
    background: #b91c1c;
  }
`;

const ActionButtons = styled.div`
  display: flex;
  gap: 4px;
`;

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
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 8px;
  padding: 24px;
  max-width: 400px;
  width: 90%;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
`;

const ModalHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  
  h3 {
    margin: 0;
    color: #1f2937;
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const CloseButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: #6b7280;
  
  &:hover {
    color: #374151;
  }
`;

const ModalActions = styled.div`
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 24px;
`;

const ConfirmButton = styled(Button)`
  background: #dc2626;
  
  &:hover {
    background: #b91c1c;
  }
`;

const CancelButton = styled(Button)`
  background: #6b7280;
  
  &:hover {
    background: #4b5563;
  }
`;

const BackButton = styled.button`
  background: #6b7280;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 24px;
  transition: all 0.2s;
  
  &:hover {
    background: #4b5563;
  }
`;

const ViewHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  
  h2 {
    color: #1f2937;
    margin: 0;
  }
  
  .count {
    color: #6b7280;
    font-size: 14px;
  }
`;

const UserTable = styled(DatabaseTable)``;
const UserTableHeader = styled(TableHeader)`
  grid-template-columns: 1fr 1fr 1fr 120px 100px 80px 100px;
`;
const UserTableRow = styled(TableRow)`
  grid-template-columns: 1fr 1fr 1fr 120px 100px 80px 100px;
`;

const SuperAdminDashboard = ({ user }) => {
  const userFormRef = useRef(null);
  const errorMessageRef = useRef(null);
  const [activeTab, setActiveTab] = useState('home');
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);
  const [isSubmittingDatabase, setIsSubmittingDatabase] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [stats, setStats] = useState({
    totalDatabases: 0,
    dbaUsers: 0,
    devUsers: 0,
    pendingRequests: 0
  });
  
  const [userForm, setUserForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    password: '',
    role: '',
    department: 'DEFAULT', // Auto-set default client
    phone: '',
    database_access: []
  });

  const [userFormErrors, setUserFormErrors] = useState({});

  const [databaseForm, setDatabaseForm] = useState({
    client_name: 'DEFAULT', // Auto-set default client
    db_name: '',
    system_username: '',
    system_password: '',
    system_cdb_password: '',
    dsn: '',
    dsn_for_cdb: '',
    alert_log_path: '',
    path_of_ebsapps_env: '',
    apps_username: '',
    apps_password: '',
    weblogic_password: '',
    ssh_port: '',
    os_user_name: '',
    os_user_password: '',
    service_name: '',
    port: '',
    application_user: '',
    application_user_password: '',
    application_hostname: '',
    db_user: '',
    db_user_password: '',
    db_hostname: ''
  });
  
  // State for clients and databases
  const [clients, setClients] = useState([]);
  const [databases, setDatabases] = useState([]);
  const [availableDatabases, setAvailableDatabases] = useState([]);
  const [allDatabases, setAllDatabases] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [databaseToDelete, setDatabaseToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [databaseToEdit, setDatabaseToEdit] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isEditing, setIsEditing] = useState(false);
  const [currentView, setCurrentView] = useState('dashboard'); // dashboard, databases, dba-users, dev-users
  const [allUsers, setAllUsers] = useState([]);
  const [userToEdit, setUserToEdit] = useState(null);
  const [userEditForm, setUserEditForm] = useState({});
  const [showUserEditModal, setShowUserEditModal] = useState(false);
  const [showUserDeleteModal, setShowUserDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [isUserEditing, setIsUserEditing] = useState(false);
  const [isUserDeleting, setIsUserDeleting] = useState(false);
  const [showPendingRequestsModal, setShowPendingRequestsModal] = useState(false);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);

  useEffect(() => {
    fetchStats();
    fetchClients();
    fetchDatabases();
  }, []);

  // Handle ESC key to close modals
  useEffect(() => {
    const handleKeyPress = (event) => {
      if (event.key === 'Escape') {
        if (showDeleteModal) {
          handleDeleteCancel();
        } else if (showEditModal) {
          handleEditCancel();
        } else if (showUserEditModal) {
          handleUserEditCancel();
        } else if (showUserDeleteModal) {
          handleUserDeleteCancel();
        }
      }
    };

    if (showDeleteModal || showEditModal || showUserEditModal || showUserDeleteModal) {
      document.addEventListener('keydown', handleKeyPress);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyPress);
    };
  }, [showDeleteModal, showEditModal, showUserEditModal, showUserDeleteModal]);

  useEffect(() => {
    // Since we're using DEFAULT client for all, show all databases
    if (userForm.department) {
      const clientDatabases = databases.filter(db =>
        db.client_name.toUpperCase() === userForm.department.toUpperCase()
      );
      setAvailableDatabases(clientDatabases);
    } else {
      setAvailableDatabases([]);
    }
  }, [userForm.department, databases]);

  // Close user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuOpen && !event.target.closest('.user-menu-container')) {
        setUserMenuOpen(false);
      }
    };

    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userMenuOpen]);

  const fetchStats = async () => {
    try {
      // Use the API service instead of raw fetch (this will use the interceptor)
      const api = (await import('../services/api.js')).default;
      console.log('📡 Fetching SuperAdmin stats...');

      const response = await api.get('/api/auth/superadmin/stats/');

      // Axios automatically parses JSON and throws on bad status
      const data = response.data;
      console.log('✅ SuperAdmin Stats received:', data);
      console.log('📊 Total Databases:', data.total_databases);
      console.log('👥 DBA Users:', data.dba_users);
      console.log('💻 Dev Users:', data.dev_users);
      console.log('⏳ Pending Requests:', data.pending_requests);

      setStats({
        totalDatabases: data.total_databases || 0,
        dbaUsers: data.dba_users || 0,
        devUsers: data.dev_users || 0,
        pendingRequests: data.pending_requests || 0
      });

      console.log('✔️ Stats state updated successfully');
    } catch (error) {
      console.error('❌ Error fetching stats:', error);
      console.error('Error response:', error.response);
      console.error('Error status:', error.response?.status);
      console.error('Error data:', error.response?.data);
      console.error('Error message:', error.message);

      // Show alert to user about the error
      alert(`Failed to load statistics: ${error.response?.data?.error || error.message}. Using default values.`);

      // Keep stats at 0 if API fails - don't use dummy data
      setStats({
        totalDatabases: 0,
        dbaUsers: 0,
        devUsers: 0,
        pendingRequests: 0
      });
    }
  };

  const fetchClients = async () => {
    try {
      const api = (await import('../services/api.js')).default;
      const response = await api.get('/api/auth/clients/');
      
      // API returns array of client names
      const clientList = response.data || [];
      setClients(clientList);
    } catch (error) {
      console.error('Error fetching clients:', error);
      // Fallback to empty array if API fails
      setClients([]);
    }
  };

  const fetchDatabases = async () => {
    // Mock data - replace with actual API call
    setDatabases([
      { id: 1, db_name: 'Production DB', client_name: 'Client A' },
      { id: 2, db_name: 'Analytics DB', client_name: 'Client A' },
      { id: 3, db_name: 'Main DB', client_name: 'Client B' },
      { id: 4, db_name: 'Reporting DB', client_name: 'Client B' },
      { id: 5, db_name: 'Core DB', client_name: 'Client C' },
    ]);
  };

  const fetchAllDatabases = async () => {
    setIsLoading(true);
    try {
      const api = (await import('../services/api.js')).default;
      const response = await api.get('/api/auth/databases/all/');
      const data = response.data;
      setAllDatabases(data.databases || []);
    } catch (error) {
      console.error('Error fetching all databases:', error);
      alert('Failed to load databases. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAllUsers = async (role = null) => {
    setIsLoading(true);
    try {
      const api = (await import('../services/api.js')).default;
      const url = role ? `/api/auth/users/all/?role=${role}` : '/api/auth/users/all/';
      const response = await api.get(url);
      const data = response.data;
      setAllUsers(data.users || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      alert('Failed to load users. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPendingRequests = async () => {
    setIsLoadingRequests(true);
    try {
      const response = await api.get('/api/auth/registration-requests/');
      // Handle both array and object responses
      const requests = Array.isArray(response.data)
        ? response.data
        : (response.data.requests || response.data.registration_requests || []);
      setPendingRequests(requests);
    } catch (error) {
      console.error('Error fetching pending requests:', error);
      alert('Failed to fetch pending requests');
      setPendingRequests([]);
    } finally {
      setIsLoadingRequests(false);
    }
  };

  const handleCardClick = async (cardType) => {
    switch (cardType) {
      case 'databases':
        setCurrentView('databases');
        await fetchAllDatabases();
        break;
      case 'dba-users':
        setCurrentView('dba-users');
        await fetchAllUsers('dba');
        break;
      case 'dev-users':
        setCurrentView('dev-users');
        await fetchAllUsers('user');
        break;
      case 'pending-requests':
        await fetchPendingRequests();
        setShowPendingRequestsModal(true);
        break;
      default:
        setCurrentView('dashboard');
    }
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
  };

  const handleDeleteClick = (database) => {
    setDatabaseToDelete(database);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!databaseToDelete) return;
    
    setIsDeleting(true);
    try {
      const api = (await import('../services/api.js')).default;
      const response = await api.delete(`/api/auth/databases/delete/${databaseToDelete.id}/`);
      
      alert(`Database "${databaseToDelete.client_name}/${databaseToDelete.db_name}" has been successfully deleted.`);
      
      // Refresh the database list
      await fetchAllDatabases();
      
      // Refresh statistics and clients list
      await fetchStats();
      await fetchClients();
      
    } catch (error) {
      console.error('Error deleting database:', error);
      const errorMessage = error.response?.data?.error || 'Failed to delete database. Please try again.';
      alert(`Delete failed: ${errorMessage}`);
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
      setDatabaseToDelete(null);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteModal(false);
    setDatabaseToDelete(null);
  };

  const handleEditClick = (database) => {
    setDatabaseToEdit(database);
    setEditForm({
      client_name: database.client_name,
      db_name: database.db_name,
      system_username: database.system_username,
      system_password: '', // Don't pre-fill password for security
      system_cdb_password: '',
      dsn: database.dsn || '',
      dsn_for_cdb: database.dsn_for_cdb || '',
      alert_log_path: database.alert_log_path || '',
      path_of_ebsapps_env: database.path_of_ebsapps_env || '',
      apps_username: database.apps_username || '',
      apps_password: '',
      weblogic_password: '',
      ssh_port: database.ssh_port || '',
      os_user_name: database.os_user_name || '',
      os_user_password: '',
      service_name: database.service_name || '',
      port: database.port || '',
      application_user: database.application_user || '',
      application_user_password: '',
      application_hostname: database.application_hostname || '',
      db_user: database.db_user || '',
      db_user_password: '',
      db_hostname: database.db_hostname || ''
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!databaseToEdit) return;
    
    setIsEditing(true);
    try {
      const api = (await import('../services/api.js')).default;
      
      // Only send fields that have values (don't send empty passwords)
      const updateData = {};
      Object.keys(editForm).forEach(key => {
        if (editForm[key] !== '' && editForm[key] !== null) {
          updateData[key] = editForm[key];
        }
      });
      
      const response = await api.put(`/api/auth/databases/edit/${databaseToEdit.id}/`, updateData);
      
      alert(`Database "${editForm.client_name}/${editForm.db_name}" has been successfully updated.`);
      
      // Refresh all lists
      await fetchAllDatabases();
      await fetchStats();
      await fetchClients();
      
    } catch (error) {
      console.error('Error updating database:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.details || 'Failed to update database. Please try again.';
      alert(`Update failed: ${errorMessage}`);
    } finally {
      setIsEditing(false);
      setShowEditModal(false);
      setDatabaseToEdit(null);
      setEditForm({});
    }
  };

  const handleEditCancel = () => {
    setShowEditModal(false);
    setDatabaseToEdit(null);
    setEditForm({});
  };

  // User management functions
  const handleUserEditClick = (user) => {
    setUserToEdit(user);
    setUserEditForm({
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      username: user.username,
      role: user.role,
      department: user.department,
      phone: user.phone,
      password: '' // Don't pre-fill password for security
    });
    setShowUserEditModal(true);
  };

  const handleUserEditSubmit = async (e) => {
    e.preventDefault();
    if (!userToEdit) return;
    
    setIsUserEditing(true);
    try {
      const api = (await import('../services/api.js')).default;
      
      // Only send fields that have values
      const updateData = {};
      Object.keys(userEditForm).forEach(key => {
        if (userEditForm[key] !== '' && userEditForm[key] !== null) {
          updateData[key] = userEditForm[key];
        }
      });
      
      const response = await api.put(`/api/auth/users/edit/${userToEdit.id}/`, updateData);
      
      alert(`User "${userEditForm.first_name} ${userEditForm.last_name}" has been successfully updated.`);
      
      // Refresh users list based on current view
      if (currentView === 'dba-users') {
        await fetchAllUsers('dba');
      } else if (currentView === 'dev-users') {
        await fetchAllUsers('user');
      }
      
      // Refresh stats
      await fetchStats();
      
    } catch (error) {
      console.error('Error updating user:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.details || 'Failed to update user. Please try again.';
      alert(`Update failed: ${errorMessage}`);
    } finally {
      setIsUserEditing(false);
      setShowUserEditModal(false);
      setUserToEdit(null);
      setUserEditForm({});
    }
  };

  const handleUserEditCancel = () => {
    setShowUserEditModal(false);
    setUserToEdit(null);
    setUserEditForm({});
  };

  const handleUserDeleteClick = (user) => {
    setUserToDelete(user);
    setShowUserDeleteModal(true);
  };

  const handleUserDeleteConfirm = async () => {
    if (!userToDelete) return;
    
    setIsUserDeleting(true);
    try {
      const api = (await import('../services/api.js')).default;
      const response = await api.delete(`/api/auth/users/delete/${userToDelete.id}/`);
      
      alert(`User "${userToDelete.full_name}" has been successfully deleted.`);
      
      // Refresh users list based on current view
      if (currentView === 'dba-users') {
        await fetchAllUsers('dba');
      } else if (currentView === 'dev-users') {
        await fetchAllUsers('user');
      }
      
      // Refresh stats
      await fetchStats();
      
    } catch (error) {
      console.error('Error deleting user:', error);
      const errorMessage = error.response?.data?.error || 'Failed to delete user. Please try again.';
      alert(`Delete failed: ${errorMessage}`);
    } finally {
      setIsUserDeleting(false);
      setShowUserDeleteModal(false);
      setUserToDelete(null);
    }
  };

  const handleUserDeleteCancel = () => {
    setShowUserDeleteModal(false);
    setUserToDelete(null);
  };

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingUser(true);
    setUserFormErrors({}); // Clear previous errors

    try {
      // Use the API service to create user
      const api = (await import('../services/api.js')).default;

      // Prepare user data
      const userData = {
        first_name: userForm.first_name,
        last_name: userForm.last_name,
        email: userForm.email,
        username: userForm.username,
        password: userForm.password,
        password_confirm: userForm.password, // Required by RegisterSerializer
        role: userForm.role,
        department: userForm.department,
        phone: userForm.phone,
        database_access: userForm.database_access
      };

      console.log('Creating user:', userData);
      const response = await api.post('/api/auth/register/', userData);

      const data = response.data;

      // Success - user created
      alert(`User "${userForm.first_name} ${userForm.last_name}" created successfully! They can now login with their credentials.`);

      // Clear the form and errors
      setUserForm({
        first_name: '',
        last_name: '',
        email: '',
        username: '',
        password: '',
        role: '',
        department: 'DEFAULT', // Reset to default client
        phone: '',
        database_access: []
      });
      setUserFormErrors({});

      // Refresh stats and users list if we're in a user view
      await fetchStats();
      if (currentView === 'dba-users' && userForm.role === 'dba') {
        await fetchAllUsers('dba');
      } else if (currentView === 'dev-users' && userForm.role === 'user') {
        await fetchAllUsers('user');
      }

    } catch (error) {
      console.error('Error creating user:', error);
      console.error('Error response data:', error.response?.data);

      // Parse error response
      const errorData = error.response?.data;

      if (errorData) {
        // Check for field-specific errors
        const fieldErrors = {};
        let hasFieldErrors = false;

        // Common field names that might have errors
        const fieldNames = ['first_name', 'last_name', 'email', 'username', 'password', 'password_confirm', 'role', 'department', 'phone'];

        fieldNames.forEach(field => {
          if (errorData[field]) {
            // Error can be a string or array of strings
            fieldErrors[field] = Array.isArray(errorData[field]) ? errorData[field][0] : errorData[field];
            hasFieldErrors = true;
          }
        });

        // Check for non_field_errors (common Django REST framework pattern)
        if (errorData.non_field_errors) {
          const nonFieldError = Array.isArray(errorData.non_field_errors)
            ? errorData.non_field_errors[0]
            : errorData.non_field_errors;
          fieldErrors.general = nonFieldError;
          hasFieldErrors = true;
        }

        // Check for detail field (another common pattern)
        if (errorData.detail) {
          const detailError = Array.isArray(errorData.detail)
            ? errorData.detail[0]
            : errorData.detail;
          if (!hasFieldErrors) {
            fieldErrors.general = detailError;
            hasFieldErrors = true;
          }
        }

        if (hasFieldErrors) {
          setUserFormErrors(fieldErrors);
          // Scroll to error message
          setTimeout(() => {
            errorMessageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 150);
        } else {
          // Try to extract any error message from various possible locations
          let generalError = 'Failed to create user. Please try again.';

          if (errorData.error) {
            generalError = typeof errorData.error === 'string' ? errorData.error : JSON.stringify(errorData.error);
          } else if (errorData.details) {
            generalError = typeof errorData.details === 'string' ? errorData.details : JSON.stringify(errorData.details);
          } else if (errorData.message) {
            generalError = errorData.message;
          } else if (typeof errorData === 'string') {
            generalError = errorData;
          } else {
            // If we still don't have a clear error, show the whole error object as a string
            generalError = `Error: ${JSON.stringify(errorData)}`;
          }

          setUserFormErrors({ general: generalError });
          // Scroll to error message
          setTimeout(() => {
            errorMessageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 150);
        }
      } else {
        // Network or other error
        setUserFormErrors({ general: 'Failed to create user. Please check your connection and try again.' });
        // Scroll to error message
        setTimeout(() => {
          errorMessageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 150);
      }
    } finally {
      setIsSubmittingUser(false);
    }
  };

  const handleDatabaseSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingDatabase(true);
    
    try {
      // Debug: Log the form data being sent
      console.log('=== FRONTEND DATABASE REGISTRATION DEBUG ===');
      console.log('Form data being sent:', databaseForm);
      console.log('Form data keys:', Object.keys(databaseForm));
      console.log('Required fields check:', {
        client_name: databaseForm.client_name,
        db_name: databaseForm.db_name,
        system_username: databaseForm.system_username,
        system_password: databaseForm.system_password
      });
      
      // Frontend validation for required fields
      const requiredFields = ['client_name', 'db_name', 'system_username', 'system_password'];
      const missingFields = requiredFields.filter(field => !databaseForm[field] || databaseForm[field].trim() === '');
      
      if (missingFields.length > 0) {
        alert(`Please fill in all required fields: ${missingFields.join(', ')}`);
        setIsSubmittingDatabase(false);
        return;
      }
      
      // Prepare the data with proper type conversion and cleanup
      const formData = {};
      
      // Process each field from databaseForm
      Object.keys(databaseForm).forEach(key => {
        const value = databaseForm[key];
        
        if (key === 'port' || key === 'ssh_port') {
          // Handle numeric fields
          formData[key] = value ? parseInt(value) : null;
        } else if (typeof value === 'string') {
          // Handle string fields - trim and convert empty strings to empty string (not null)
          const trimmed = value.trim();
          formData[key] = trimmed;
        } else {
          // Handle other types as-is
          formData[key] = value;
        }
      });
      
      
      // Remove null values and empty strings for optional fields to avoid backend issues
      Object.keys(formData).forEach(key => {
        if (formData[key] === null || formData[key] === undefined || 
            (typeof formData[key] === 'string' && formData[key].trim() === '')) {
          delete formData[key];
        }
      });
      
      // Ensure required fields are not deleted
      requiredFields.forEach(field => {
        if (!formData[field]) {
          formData[field] = databaseForm[field] || '';
        }
      });
      
      console.log('Prepared form data with type conversion:', formData);
      console.log('HOSTNAME DEBUG - db_hostname value:', formData.db_hostname);
      console.log('HOSTNAME DEBUG - application_hostname value:', formData.application_hostname);
      console.log('PORT DEBUG - port value:', formData.port, typeof formData.port);
      
      // Use the API service with JWT authentication
      console.log('Making API request to /api/auth/database/register/');
      const response = await api.post('/api/auth/database/register/', formData);
      
      const data = response.data;
      
      // Axios success - no need to check response.ok
      alert(`Database registered successfully! ${data.connection_test}`);
      setDatabaseForm({
        client_name: 'DEFAULT', // Reset to default client
        db_name: '',
        system_username: '',
        system_password: '',
        system_cdb_password: '',
        dsn: '',
        dsn_for_cdb: '',
        alert_log_path: '',
        path_of_ebsapps_env: '',
        apps_username: '',
        apps_password: '',
        weblogic_password: '',
        ssh_port: '',
        os_user_name: '',
        os_user_password: '',
        service_name: '',
        port: '',
        application_user: '',
        application_user_password: '',
        application_hostname: '',
        db_user: '',
        db_user_password: '',
        db_hostname: ''
      });
      fetchDatabases(); // Refresh databases list
      fetchStats(); // Refresh statistics
      fetchClients(); // Refresh clients list
    } catch (error) {
      console.error('Error registering database:', error);
      console.error('Error response data:', error.response?.data);
      console.error('Error status:', error.response?.status);
      console.error('Connection params used by backend:', error.response?.data?.connection_params);
      console.error('Full error object:', {
        message: error.message,
        response: error.response,
        config: error.config
      });
      
      const errorMessage = error.response?.data?.error || error.response?.data?.details || 'Network error. Please check your connection and try again.';
      const connectionParams = error.response?.data?.connection_params;
      const connectionDetails = connectionParams ? 
        `\n\nBackend used these connection params:\nHost: ${connectionParams.host}\nPort: ${connectionParams.port}\nService: ${connectionParams.service_name}\nUsername: ${connectionParams.username}` : '';
      const fullDetails = error.response?.data?.received_data ? 
        `\n\nReceived data: ${JSON.stringify(error.response.data.received_data, null, 2)}` : '';
      
      alert(`Database registration failed: ${errorMessage}${connectionDetails}${fullDetails}`);
    } finally {
      setIsSubmittingDatabase(false);
    }
  };

  const handleDatabaseAccessChange = (databaseId, checked) => {
    setUserForm(prev => ({
      ...prev,
      database_access: checked
        ? [...prev.database_access, databaseId]
        : prev.database_access.filter(id => id !== databaseId)
    }));
  };

  const renderHomeTab = () => (
    <>
      <StatsGrid>
        <StatCard 
          color="#dc2626" 
          clickable={true}
          onClick={() => handleCardClick('databases')}
        >
          <div className="icon">
            <Database size={24} />
          </div>
          <div className="content">
            <p className="title">Total Databases</p>
            <p className="value">{stats.totalDatabases}</p>
          </div>
        </StatCard>
        
        <StatCard 
          color="#059669"
          clickable={true}
          onClick={() => handleCardClick('dba-users')}
        >
          <div className="icon">
            <Users size={24} />
          </div>
          <div className="content">
            <p className="title">DBA Users</p>
            <p className="value">{stats.dbaUsers}</p>
          </div>
        </StatCard>
        
        <StatCard 
          color="#3b82f6"
          clickable={true}
          onClick={() => handleCardClick('dev-users')}
        >
          <div className="icon">
            <Users size={24} />
          </div>
          <div className="content">
            <p className="title">Developer Users</p>
            <p className="value">{stats.devUsers}</p>
          </div>
        </StatCard>
        
        <StatCard
          color="#f59e0b"
          clickable={true}
          onClick={() => handleCardClick('pending-requests')}
        >
          <div className="icon">
            <AlertTriangle size={24} />
          </div>
          <div className="content">
            <p className="title">Pending Requests</p>
            <p className="value">{stats.pendingRequests}</p>
          </div>
        </StatCard>
      </StatsGrid>
      
      <FormsSection>
        <FormCard ref={userFormRef}>
          <h3>
            <Plus size={20} />
            Add New User
          </h3>
          <Form onSubmit={handleUserSubmit}>
            <div ref={errorMessageRef}>
              {userFormErrors.general && (
                <GeneralError>
                  <AlertTriangle size={16} />
                  <span>{userFormErrors.general}</span>
                </GeneralError>
              )}
            </div>

            <InputGroup>
              <Label>First Name</Label>
              <Input
                type="text"
                value={userForm.first_name}
                onChange={(e) => {
                  setUserForm(prev => ({ ...prev, first_name: e.target.value }));
                  if (userFormErrors.first_name) {
                    setUserFormErrors(prev => ({ ...prev, first_name: '' }));
                  }
                }}
                error={userFormErrors.first_name}
                required
              />
              {userFormErrors.first_name && (
                <ErrorMessage>⚠️ {userFormErrors.first_name}</ErrorMessage>
              )}
            </InputGroup>

            <InputGroup>
              <Label>Last Name</Label>
              <Input
                type="text"
                value={userForm.last_name}
                onChange={(e) => setUserForm(prev => ({ ...prev, last_name: e.target.value }))}
                error={userFormErrors.last_name}
                required
              />
              {userFormErrors.last_name && (
                <ErrorMessage>⚠️ {userFormErrors.last_name}</ErrorMessage>
              )}
            </InputGroup>

            <InputGroup>
              <Label>Email</Label>
              <Input
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm(prev => ({ ...prev, email: e.target.value }))}
                error={userFormErrors.email}
                required
              />
              {userFormErrors.email && (
                <ErrorMessage>⚠️ {userFormErrors.email}</ErrorMessage>
              )}
            </InputGroup>

            <InputGroup>
              <Label>Username</Label>
              <Input
                type="text"
                value={userForm.username}
                onChange={(e) => setUserForm(prev => ({ ...prev, username: e.target.value }))}
                error={userFormErrors.username}
                required
              />
              {userFormErrors.username && (
                <ErrorMessage>⚠️ {userFormErrors.username}</ErrorMessage>
              )}
            </InputGroup>

            <InputGroup>
              <Label>Password</Label>
              <Input
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm(prev => ({ ...prev, password: e.target.value }))}
                error={userFormErrors.password}
                required
              />
              {userFormErrors.password && (
                <ErrorMessage>⚠️ {userFormErrors.password}</ErrorMessage>
              )}
            </InputGroup>
            
            <InputGroup>
              <Label>Role</Label>
              <Select
                value={userForm.role}
                onChange={(e) => setUserForm(prev => ({ ...prev, role: e.target.value }))}
                error={userFormErrors.role}
                required
              >
                <option value="">Select Role</option>
                <option value="superadmin">Super Administrator</option>
                <option value="dba">Database Administrator</option>
                <option value="user">Developer</option>
              </Select>
              {userFormErrors.role && (
                <ErrorMessage>⚠️ {userFormErrors.role}</ErrorMessage>
              )}
            </InputGroup>

            {/* Client field is auto-set to DEFAULT - hidden from user */}

            <InputGroup>
              <Label>Phone</Label>
              <Input
                type="tel"
                value={userForm.phone}
                onChange={(e) => setUserForm(prev => ({ ...prev, phone: e.target.value }))}
                error={userFormErrors.phone}
              />
              {userFormErrors.phone && (
                <ErrorMessage>⚠️ {userFormErrors.phone}</ErrorMessage>
              )}
            </InputGroup>
            
            {availableDatabases.length > 0 && (
              <InputGroup>
                <Label>Database Access</Label>
                <MultiSelect>
                  {availableDatabases.map(db => (
                    <CheckboxItem key={db.id}>
                      <input
                        type="checkbox"
                        checked={userForm.database_access.includes(db.id)}
                        onChange={(e) => handleDatabaseAccessChange(db.id, e.target.checked)}
                      />
                      {db.db_name}
                    </CheckboxItem>
                  ))}
                </MultiSelect>
              </InputGroup>
            )}
            
            <Button type="submit" disabled={isSubmittingUser}>
              <Plus size={16} />
              {isSubmittingUser ? 'Creating User...' : 'Create User'}
            </Button>
          </Form>
        </FormCard>
        
        <FormCard>
          <h3>
            <Database size={20} />
            Register Database
          </h3>
          <Form onSubmit={handleDatabaseSubmit}>
            {/* Mandatory Fields */}
            {/* Client Name is auto-set to DEFAULT - hidden from user */}

            <InputGroup>
              <Label>Database Name *</Label>
              <Input
                type="text"
                value={databaseForm.db_name}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, db_name: e.target.value }))}
                required
              />
            </InputGroup>
            
            <InputGroup>
              <Label>System Username *</Label>
              <Input
                type="text"
                value={databaseForm.system_username}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, system_username: e.target.value }))}
                required
              />
            </InputGroup>
            
            <InputGroup>
              <Label>System Password *</Label>
              <Input
                type="password"
                value={databaseForm.system_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, system_password: e.target.value }))}
                required
              />
            </InputGroup>
            
            {/* Optional Fields */}
            <InputGroup>
              <Label>System CDB Password</Label>
              <Input
                type="password"
                value={databaseForm.system_cdb_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, system_cdb_password: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>DSN</Label>
              <Input
                type="text"
                value={databaseForm.dsn}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, dsn: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>DSN for CDB</Label>
              <Input
                type="text"
                value={databaseForm.dsn_for_cdb}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, dsn_for_cdb: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Alert Log Path</Label>
              <Input
                type="text"
                value={databaseForm.alert_log_path}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, alert_log_path: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Path of ebsapps.env</Label>
              <Input
                type="text"
                value={databaseForm.path_of_ebsapps_env}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, path_of_ebsapps_env: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Apps Username</Label>
              <Input
                type="text"
                value={databaseForm.apps_username}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, apps_username: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Apps Password</Label>
              <Input
                type="password"
                value={databaseForm.apps_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, apps_password: e.target.value }))}
              />
            </InputGroup>

            <InputGroup>
              <Label>WebLogic Password</Label>
              <Input
                type="password"
                value={databaseForm.weblogic_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, weblogic_password: e.target.value }))}
                placeholder="Required for EBS Application bounce"
              />
            </InputGroup>

            <InputGroup>
              <Label>SSH Port</Label>
              <Input
                type="number"
                value={databaseForm.ssh_port}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, ssh_port: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>OS User Name (Optional)</Label>
              <Input
                type="text"
                value={databaseForm.os_user_name}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, os_user_name: e.target.value }))}
                placeholder="Leave blank for direct DB/App user SSH login"
              />
              <small style={{ color: '#666', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                For instances with OS user authentication, provide OS user credentials. For direct access, leave blank and ensure DB User or Application User credentials are provided.
              </small>
            </InputGroup>

            <InputGroup>
              <Label>OS User Password (Optional)</Label>
              <Input
                type="password"
                value={databaseForm.os_user_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, os_user_password: e.target.value }))}
                placeholder="Leave blank for direct login"
              />
            </InputGroup>

            <InputGroup>
              <Label>Service Name</Label>
              <Input
                type="text"
                value={databaseForm.service_name}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, service_name: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Port</Label>
              <Input
                type="number"
                value={databaseForm.port}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, port: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Application User</Label>
              <Input
                type="text"
                value={databaseForm.application_user}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, application_user: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Application User Password</Label>
              <Input
                type="password"
                value={databaseForm.application_user_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, application_user_password: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>Application Hostname</Label>
              <Input
                type="text"
                value={databaseForm.application_hostname}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, application_hostname: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>DB User</Label>
              <Input
                type="text"
                value={databaseForm.db_user}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, db_user: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>DB User Password</Label>
              <Input
                type="password"
                value={databaseForm.db_user_password}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, db_user_password: e.target.value }))}
              />
            </InputGroup>
            
            <InputGroup>
              <Label>DB Hostname</Label>
              <Input
                type="text"
                value={databaseForm.db_hostname}
                onChange={(e) => setDatabaseForm(prev => ({ ...prev, db_hostname: e.target.value }))}
              />
            </InputGroup>
            
            <Button type="submit" disabled={isSubmittingDatabase}>
              <Database size={16} />
              {isSubmittingDatabase ? 'Testing Connection...' : 'Register Database'}
            </Button>
          </Form>
        </FormCard>
      </FormsSection>
    </>
  );

  const renderDatabaseView = () => (
    <div>
      <BackButton onClick={handleBackToDashboard}>
        ← Back to Dashboard
      </BackButton>
      
      <ViewHeader>
        <h2>All Registered Databases</h2>
        <div className="count">
          Total: {allDatabases.length} databases
        </div>
      </ViewHeader>
      
      {isLoading ? (
        <LoadingSpinner>
          Loading databases...
        </LoadingSpinner>
      ) : allDatabases.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#6b7280' }}>
          <Database size={48} color="#dc2626" style={{ marginBottom: '16px' }} />
          <h3 style={{ margin: '0 0 8px 0' }}>No Databases Found</h3>
          <p style={{ margin: 0 }}>No databases have been registered yet.</p>
        </div>
      ) : (
        <DatabaseTable>
          <TableHeader>
            <div>Client Name</div>
            <div>Database Name</div>
            <div>System User</div>
            <div>Port</div>
            <div>DB Hostname</div>
            <div>Created By</div>
            <div>Actions</div>
          </TableHeader>
          {allDatabases.map((db) => (
            <TableRow key={db.id}>
              <div style={{ fontWeight: '500' }}>{db.client_name}</div>
              <div>{db.db_name}</div>
              <div>{db.system_username}</div>
              <div>{db.port || 'N/A'}</div>
              <div title={db.db_hostname} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {db.db_hostname || 'N/A'}
              </div>
              <div>{db.created_by}</div>
              <div>
                <ActionButtons>
                  <EditButton 
                    onClick={() => handleEditClick(db)}
                    title={`Edit ${db.client_name}/${db.db_name}`}
                  >
                    <Edit size={16} />
                  </EditButton>
                  <DeleteButton 
                    onClick={() => handleDeleteClick(db)}
                    title={`Delete ${db.client_name}/${db.db_name}`}
                  >
                    <Trash2 size={16} />
                  </DeleteButton>
                </ActionButtons>
              </div>
            </TableRow>
          ))}
        </DatabaseTable>
      )}
    </div>
  );

  const renderUsersView = (userType) => {
    const title = userType === 'dba' ? 'DBA Users' : 'Developer Users';
    const icon = userType === 'dba' ? '#059669' : '#3b82f6';
    
    return (
      <div>
        <BackButton onClick={handleBackToDashboard}>
          ← Back to Dashboard
        </BackButton>
        
        <ViewHeader>
          <h2>{title}</h2>
          <div className="count">
            Total: {allUsers.length} users
          </div>
        </ViewHeader>
        
        {isLoading ? (
          <LoadingSpinner>
            Loading users...
          </LoadingSpinner>
        ) : allUsers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#6b7280' }}>
            <Users size={48} color={icon} style={{ marginBottom: '16px' }} />
            <h3 style={{ margin: '0 0 8px 0' }}>No {title} Found</h3>
            <p style={{ margin: 0 }}>No {title.toLowerCase()} have been registered yet.</p>
          </div>
        ) : (
          <UserTable>
            <UserTableHeader>
              <div>Name</div>
              <div>Email</div>
              <div>Username</div>
              <div>Role</div>
              <div>Client</div>
              <div>Last Login</div>
              <div>Actions</div>
            </UserTableHeader>
            {allUsers.map((user) => (
              <UserTableRow key={user.id}>
                <div style={{ fontWeight: '500' }}>{user.full_name}</div>
                <div>{user.email}</div>
                <div>{user.username}</div>
                <div>
                  <span style={{
                    background: user.role === 'superadmin' ? '#7c3aed' : userType === 'dba' ? '#059669' : '#3b82f6',
                    color: 'white',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}>
                    {user.role === 'superadmin' ? 'Super Admin' : user.role === 'dba' ? 'DBA' : 'Developer'}
                  </span>
                </div>
                <div>{user.department || 'N/A'}</div>
                <div>{user.last_login === 'Never' ? 'Never' : new Date(user.last_login).toLocaleDateString()}</div>
                <div>
                  <ActionButtons>
                    <EditButton 
                      onClick={() => handleUserEditClick(user)}
                      title={`Edit ${user.full_name}`}
                    >
                      <Edit size={16} />
                    </EditButton>
                    <DeleteButton 
                      onClick={() => handleUserDeleteClick(user)}
                      title={`Delete ${user.full_name}`}
                    >
                      <Trash2 size={16} />
                    </DeleteButton>
                  </ActionButtons>
                </div>
              </UserTableRow>
            ))}
          </UserTable>
        )}
      </div>
    );
  };

  const renderAnalyticsTab = () => (
    <div style={{ textAlign: 'center', padding: '60px 0' }}>
      <BarChart3 size={64} color="#dc2626" />
      <h3 style={{ margin: '24px 0 16px 0', color: '#1f2937' }}>Analytics Dashboard</h3>
      <p style={{ color: '#6b7280', margin: 0 }}>Analytics and reporting features coming soon...</p>
    </div>
  );

  const handleLogout = async () => {
    try {
      // Call logout API to deactivate session on server
      await api.post('/api/auth/logout/', {
        refresh_token: localStorage.getItem('refreshToken')
      });
    } catch (err) {
      console.error('Logout API error:', err);
      // Continue with logout even if API call fails
    } finally {
      // Clear all authentication and connection data
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('connectedDatabase');
      localStorage.removeItem('connectionTimestamps');
      window.location.href = '/login';
    }
  };

  return (
    <DashboardContainer>
      <Header>
        <Logo>
          <img
            src={gbLogo}
            alt="GapBlue Software Labs"
            className="logo-image"
          />
        </Logo>
        <HeaderRight>
          <ConcurrentSessionIndicator />
          <UserMenuContainer className="user-menu-container">
            <UserMenuButton onClick={() => setUserMenuOpen(!userMenuOpen)}>
              <div className="avatar">
                {user?.first_name?.[0]}{user?.last_name?.[0]}
              </div>
              <div className="user-info">
                <div className="name">{user?.first_name} {user?.last_name}</div>
                <div className="role">Super Admin</div>
              </div>
              <ChevronDown size={16} className="chevron" />
            </UserMenuButton>
            {userMenuOpen && (
              <UserDropdown>
                <button className="dropdown-item logout" onClick={handleLogout}>
                  <LogOut className="icon" />
                  Logout
                </button>
              </UserDropdown>
            )}
          </UserMenuContainer>
        </HeaderRight>
      </Header>

      <NavigationBar>
        <TabsContainer>
          <Tab
            active={activeTab === 'home'}
            onClick={() => {
              setActiveTab('home');
              setCurrentView('dashboard');
            }}
          >
            <Home size={20} />
            Home
          </Tab>
          <Tab
            active={activeTab === 'analytics'}
            onClick={() => {
              setActiveTab('analytics');
              setCurrentView('dashboard');
            }}
          >
            <BarChart3 size={20} />
            Analytics
          </Tab>
        </TabsContainer>
      </NavigationBar>

      <DashboardContent>
      {activeTab === 'home' && currentView === 'dashboard' && renderHomeTab()}
      {currentView === 'databases' && renderDatabaseView()}
      {currentView === 'dba-users' && renderUsersView('dba')}
      {currentView === 'dev-users' && renderUsersView('user')}
      {activeTab === 'analytics' && renderAnalyticsTab()}
      
      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <Modal>
          <ModalContent>
            <ModalHeader>
              <h3>
                <Trash2 size={20} color="#dc2626" />
                Confirm Delete
              </h3>
              <CloseButton onClick={handleDeleteCancel}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>
            
            <div style={{ color: '#374151', lineHeight: '1.5' }}>
              <p>Are you sure you want to delete this database?</p>
              {databaseToDelete && (
                <div style={{ 
                  background: '#f9fafb', 
                  padding: '12px', 
                  borderRadius: '6px', 
                  margin: '12px 0',
                  border: '1px solid #e5e7eb'
                }}>
                  <strong>Client:</strong> {databaseToDelete.client_name}<br />
                  <strong>Database:</strong> {databaseToDelete.db_name}<br />
                  <strong>System User:</strong> {databaseToDelete.system_username}
                </div>
              )}
              <p style={{ color: '#dc2626', fontSize: '14px', margin: '16px 0 0 0' }}>
                <strong>Warning:</strong> This action will permanently remove all database credentials and access records. This cannot be undone.
              </p>
            </div>
            
            <ModalActions>
              <CancelButton onClick={handleDeleteCancel}>
                Cancel
              </CancelButton>
              <ConfirmButton 
                onClick={handleDeleteConfirm} 
                disabled={isDeleting}
              >
                <Trash2 size={16} />
                {isDeleting ? 'Deleting...' : 'Delete Database'}
              </ConfirmButton>
            </ModalActions>
          </ModalContent>
        </Modal>
      )}
      
      {/* Edit Database Modal */}
      {showEditModal && (
        <Modal>
          <ModalContent style={{ maxWidth: '700px', maxHeight: '90vh', overflow: 'auto' }}>
            <ModalHeader>
              <h3>
                <Edit size={20} color="#059669" />
                Edit Database
              </h3>
              <CloseButton onClick={handleEditCancel}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>
            
            <Form onSubmit={handleEditSubmit} style={{ maxHeight: '60vh', padding: '0 16px 0 0' }}>
              {/* Mandatory Fields */}
              <InputGroup>
                <Label>Client Name *</Label>
                <Input
                  type="text"
                  value={editForm.client_name || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, client_name: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Database Name *</Label>
                <Input
                  type="text"
                  value={editForm.db_name || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, db_name: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>System Username *</Label>
                <Input
                  type="text"
                  value={editForm.system_username || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, system_username: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>System Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.system_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, system_password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>

              <InputGroup>
                <Label>System CDB Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.system_cdb_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, system_cdb_password: e.target.value }))}
                  placeholder="Enter new CDB password or leave blank"
                />
              </InputGroup>

              <InputGroup>
                <Label>DSN</Label>
                <Input
                  type="text"
                  value={editForm.dsn || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, dsn: e.target.value }))}
                />
              </InputGroup>

              <InputGroup>
                <Label>DSN for CDB</Label>
                <Input
                  type="text"
                  value={editForm.dsn_for_cdb || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, dsn_for_cdb: e.target.value }))}
                />
              </InputGroup>

              <InputGroup>
                <Label>Alert Log Path</Label>
                <Input
                  type="text"
                  value={editForm.alert_log_path || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, alert_log_path: e.target.value }))}
                />
              </InputGroup>

              <InputGroup>
                <Label>Path of EBSapps.env</Label>
                <Input
                  type="text"
                  value={editForm.path_of_ebsapps_env || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, path_of_ebsapps_env: e.target.value }))}
                />
              </InputGroup>

              <InputGroup>
                <Label>DB Hostname</Label>
                <Input
                  type="text"
                  value={editForm.db_hostname || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, db_hostname: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Port</Label>
                <Input
                  type="number"
                  value={editForm.port || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, port: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Service Name</Label>
                <Input
                  type="text"
                  value={editForm.service_name || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, service_name: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Application Hostname</Label>
                <Input
                  type="text"
                  value={editForm.application_hostname || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, application_hostname: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Apps Username</Label>
                <Input
                  type="text"
                  value={editForm.apps_username || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, apps_username: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Apps Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.apps_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, apps_password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>

              <InputGroup>
                <Label>WebLogic Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.weblogic_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, weblogic_password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>
              
              <InputGroup>
                <Label>OS User Name (Optional)</Label>
                <Input
                  type="text"
                  value={editForm.os_user_name || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, os_user_name: e.target.value }))}
                  placeholder="Leave blank for direct DB/App user SSH login"
                />
                <small style={{ color: '#666', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                  For instances with OS user authentication, provide OS user credentials. For direct access, leave blank.
                </small>
              </InputGroup>

              <InputGroup>
                <Label>OS User Password (Optional - leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.os_user_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, os_user_password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>

              <InputGroup>
                <Label>Application User</Label>
                <Input
                  type="text"
                  value={editForm.application_user || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, application_user: e.target.value }))}
                />
              </InputGroup>

              <InputGroup>
                <Label>Application User Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.application_user_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, application_user_password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>

              <InputGroup>
                <Label>DB User</Label>
                <Input
                  type="text"
                  value={editForm.db_user || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, db_user: e.target.value }))}
                />
              </InputGroup>

              <InputGroup>
                <Label>DB User Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={editForm.db_user_password || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, db_user_password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>

              <InputGroup>
                <Label>SSH Port</Label>
                <Input
                  type="number"
                  value={editForm.ssh_port || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, ssh_port: e.target.value }))}
                />
              </InputGroup>
            </Form>
            
            <ModalActions>
              <CancelButton onClick={handleEditCancel}>
                Cancel
              </CancelButton>
              <ConfirmButton 
                onClick={handleEditSubmit} 
                disabled={isEditing}
                style={{ background: '#059669' }}
              >
                <Edit size={16} />
                {isEditing ? 'Updating...' : 'Update Database'}
              </ConfirmButton>
            </ModalActions>
          </ModalContent>
        </Modal>
      )}
      
      {/* Edit User Modal */}
      {showUserEditModal && (
        <Modal>
          <ModalContent style={{ maxWidth: '500px' }}>
            <ModalHeader>
              <h3>
                <Edit size={20} color="#059669" />
                Edit User
              </h3>
              <CloseButton onClick={handleUserEditCancel}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>
            
            <Form onSubmit={handleUserEditSubmit}>
              <InputGroup>
                <Label>First Name *</Label>
                <Input
                  type="text"
                  value={userEditForm.first_name || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, first_name: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Last Name *</Label>
                <Input
                  type="text"
                  value={userEditForm.last_name || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, last_name: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={userEditForm.email || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Username *</Label>
                <Input
                  type="text"
                  value={userEditForm.username || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, username: e.target.value }))}
                  required
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Role *</Label>
                <Select
                  value={userEditForm.role || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, role: e.target.value }))}
                  required
                >
                  <option value="">Select Role</option>
                  <option value="dba">Database Administrator</option>
                  <option value="user">Developer</option>
                </Select>
              </InputGroup>
              
              <InputGroup>
                <Label>Client</Label>
                <Input
                  type="text"
                  value={userEditForm.department || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, department: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>Phone</Label>
                <Input
                  type="tel"
                  value={userEditForm.phone || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, phone: e.target.value }))}
                />
              </InputGroup>
              
              <InputGroup>
                <Label>New Password (leave blank to keep current)</Label>
                <Input
                  type="password"
                  value={userEditForm.password || ''}
                  onChange={(e) => setUserEditForm(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="Enter new password or leave blank"
                />
              </InputGroup>
            </Form>
            
            <ModalActions>
              <CancelButton onClick={handleUserEditCancel}>
                Cancel
              </CancelButton>
              <ConfirmButton 
                onClick={handleUserEditSubmit} 
                disabled={isUserEditing}
                style={{ background: '#059669' }}
              >
                <Edit size={16} />
                {isUserEditing ? 'Updating...' : 'Update User'}
              </ConfirmButton>
            </ModalActions>
          </ModalContent>
        </Modal>
      )}
      
      {/* Delete User Confirmation Modal */}
      {showUserDeleteModal && (
        <Modal>
          <ModalContent>
            <ModalHeader>
              <h3>
                <Trash2 size={20} color="#dc2626" />
                Confirm Delete User
              </h3>
              <CloseButton onClick={handleUserDeleteCancel}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>

            <div style={{ color: '#374151', lineHeight: '1.5' }}>
              <p>Are you sure you want to delete this user?</p>
              {userToDelete && (
                <div style={{
                  background: '#f9fafb',
                  padding: '12px',
                  borderRadius: '6px',
                  margin: '12px 0',
                  border: '1px solid #e5e7eb'
                }}>
                  <strong>Name:</strong> {userToDelete.full_name}<br />
                  <strong>Email:</strong> {userToDelete.email}<br />
                  <strong>Role:</strong> {userToDelete.role === 'superadmin' ? 'Super Administrator' : userToDelete.role === 'dba' ? 'Database Administrator' : 'Developer'}
                </div>
              )}
              <p style={{ color: '#dc2626', fontSize: '14px', margin: '16px 0 0 0' }}>
                <strong>Warning:</strong> This action will permanently remove the user account and all associated access records. This cannot be undone.
              </p>
            </div>

            <ModalActions>
              <CancelButton onClick={handleUserDeleteCancel}>
                Cancel
              </CancelButton>
              <ConfirmButton
                onClick={handleUserDeleteConfirm}
                disabled={isUserDeleting}
              >
                <Trash2 size={16} />
                {isUserDeleting ? 'Deleting...' : 'Delete User'}
              </ConfirmButton>
            </ModalActions>
          </ModalContent>
        </Modal>
      )}

      {/* Pending Requests Modal */}
      {showPendingRequestsModal && (
        <Modal>
          <ModalContent style={{
            maxWidth: '950px',
            maxHeight: '90vh',
            background: 'linear-gradient(to bottom, #fafafa 0%, #f5f5f5 100%)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
          }}>
            <ModalHeader style={{
              borderBottom: '1px solid #e5e5e5',
              background: 'linear-gradient(to right, #ffffff, #fafafa)',
              padding: '24px'
            }}>
              <div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  color: '#0a0a0a',
                  letterSpacing: '-0.5px',
                  margin: '0 0 4px 0'
                }}>
                  Pending Registration Requests
                </h3>
                <p style={{
                  fontSize: '13px',
                  color: '#737373',
                  margin: 0,
                  fontWeight: '400'
                }}>
                  Review and approve or reject user registration requests
                </p>
              </div>
              <CloseButton onClick={() => setShowPendingRequestsModal(false)}>
                <X size={20} />
              </CloseButton>
            </ModalHeader>

            {isLoadingRequests ? (
              <LoadingSpinner style={{ padding: '60px', color: '#737373', fontSize: '14px' }}>
                Loading pending requests...
              </LoadingSpinner>
            ) : pendingRequests.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 24px', color: '#737373' }}>
                <div style={{
                  width: '80px',
                  height: '80px',
                  margin: '0 auto 20px',
                  background: 'linear-gradient(135deg, #f5f5f5, #e5e5e5)',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <AlertTriangle size={36} color="#a3a3a3" style={{ opacity: 0.6 }} />
                </div>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: '600', color: '#404040' }}>
                  No Pending Requests
                </h3>
                <p style={{ margin: 0, fontSize: '14px', color: '#737373' }}>
                  All registration requests have been processed
                </p>
              </div>
            ) : (
              <div style={{ maxHeight: '65vh', overflowY: 'auto', padding: '16px' }}>
                {pendingRequests.map((request, index) => (
                  <div
                    key={request.id}
                    style={{
                      background: '#ffffff',
                      padding: '16px',
                      borderRadius: '10px',
                      marginBottom: '10px',
                      border: '1px solid #e5e5e5',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
                      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                      position: 'relative',
                      overflow: 'hidden'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.08)';
                      e.currentTarget.style.transform = 'translateY(-1px)';
                      e.currentTarget.style.borderColor = '#d4d4d4';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.04)';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.borderColor = '#e5e5e5';
                    }}
                  >
                    {/* Request number badge */}
                    <div style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'linear-gradient(135deg, #f5f5f5, #e5e5e5)',
                      color: '#525252',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      fontSize: '10px',
                      fontWeight: '600',
                      letterSpacing: '0.3px'
                    }}>
                      #{index + 1}
                    </div>

                    {/* User info header - name and avatar only */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', paddingBottom: '14px', borderBottom: '1px solid #f5f5f5' }}>
                      <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #e5e5e5, #d4d4d4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '14px',
                        fontWeight: '600',
                        color: '#525252',
                        flexShrink: 0
                      }}>
                        {request.first_name.charAt(0)}{request.last_name.charAt(0)}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 style={{
                          margin: 0,
                          fontSize: '16px',
                          fontWeight: '600',
                          color: '#0a0a0a',
                          letterSpacing: '-0.2px'
                        }}>
                          {request.first_name} {request.last_name}
                        </h4>
                      </div>
                    </div>

                    {/* Details grid with username and email */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '14px',
                      marginBottom: '14px'
                    }}>
                      <div>
                        <div style={{
                          fontSize: '10px',
                          color: '#737373',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          fontWeight: '600',
                          marginBottom: '6px'
                        }}>
                          Username
                        </div>
                        <div style={{
                          fontSize: '13px',
                          color: '#171717',
                          fontWeight: '500',
                          fontFamily: 'monospace',
                          background: '#fafafa',
                          padding: '6px 8px',
                          borderRadius: '4px',
                          border: '1px solid #f0f0f0',
                          wordBreak: 'break-all'
                        }}>
                          {request.username || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div style={{
                          fontSize: '10px',
                          color: '#737373',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          fontWeight: '600',
                          marginBottom: '6px'
                        }}>
                          Email
                        </div>
                        <div style={{
                          fontSize: '13px',
                          color: '#171717',
                          fontWeight: '500',
                          wordBreak: 'break-all'
                        }}>
                          {request.email}
                        </div>
                      </div>
                      <div>
                        <div style={{
                          fontSize: '10px',
                          color: '#737373',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          fontWeight: '600',
                          marginBottom: '6px'
                        }}>
                          Role
                        </div>
                        <div style={{
                          display: 'inline-block',
                          padding: '6px 10px',
                          background: 'linear-gradient(135deg, #fafafa, #f0f0f0)',
                          color: '#262626',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: '600',
                          border: '1px solid #e5e5e5'
                        }}>
                          {request.role === 'superadmin' ? 'Super Administrator' : request.role === 'dba' ? 'Database Administrator' : 'Developer'}
                        </div>
                      </div>
                      <div>
                        <div style={{
                          fontSize: '10px',
                          color: '#737373',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          fontWeight: '600',
                          marginBottom: '6px'
                        }}>
                          Client
                        </div>
                        <div style={{
                          fontSize: '13px',
                          color: '#171717',
                          fontWeight: '500',
                          wordBreak: 'break-word'
                        }}>
                          {request.department || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div style={{
                          fontSize: '10px',
                          color: '#737373',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          fontWeight: '600',
                          marginBottom: '6px'
                        }}>
                          Phone
                        </div>
                        <div style={{
                          fontSize: '13px',
                          color: '#171717',
                          fontWeight: '500',
                          wordBreak: 'break-all'
                        }}>
                          {request.phone || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div style={{
                          fontSize: '10px',
                          color: '#737373',
                          textTransform: 'uppercase',
                          letterSpacing: '0.8px',
                          fontWeight: '600',
                          marginBottom: '6px'
                        }}>
                          Requested At
                        </div>
                        <div style={{
                          fontSize: '13px',
                          color: '#171717',
                          fontWeight: '500'
                        }}>
                          {new Date(request.created_at).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Compact action buttons */}
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      marginTop: '12px',
                      paddingTop: '12px',
                      borderTop: '1px solid #f5f5f5'
                    }}>
                      <button
                        onClick={async () => {
                          try {
                            await api.post(`/api/auth/approve-request/${request.id}/`);
                            alert(`Approved registration for ${request.first_name} ${request.last_name}`);
                            await fetchPendingRequests();
                            await fetchStats();
                          } catch (error) {
                            alert(`Failed to approve: ${error.response?.data?.error || 'Unknown error'}`);
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: '8px 16px',
                          background: 'linear-gradient(135deg, #16a34a, #15803d)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.3px'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.boxShadow = '0 3px 8px rgba(22, 163, 74, 0.3)';
                          e.currentTarget.style.background = 'linear-gradient(135deg, #15803d, #166534)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.style.boxShadow = '0 2px 4px rgba(22, 163, 74, 0.2)';
                          e.currentTarget.style.background = 'linear-gradient(135deg, #16a34a, #15803d)';
                        }}
                      >
                        ✓ Approve
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            await api.post(`/api/auth/reject-request/${request.id}/`);
                            alert(`Rejected registration for ${request.first_name} ${request.last_name}`);
                            await fetchPendingRequests();
                            await fetchStats();
                          } catch (error) {
                            alert(`Failed to reject: ${error.response?.data?.error || 'Unknown error'}`);
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: '8px 16px',
                          background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          boxShadow: '0 2px 4px rgba(220, 38, 38, 0.2)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.3px'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.boxShadow = '0 3px 8px rgba(220, 38, 38, 0.3)';
                          e.currentTarget.style.background = 'linear-gradient(135deg, #b91c1c, #991b1b)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.style.boxShadow = '0 2px 4px rgba(220, 38, 38, 0.2)';
                          e.currentTarget.style.background = 'linear-gradient(135deg, #dc2626, #b91c1c)';
                        }}
                      >
                        ✕ Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ModalContent>
        </Modal>
      )}
      </DashboardContent>
    </DashboardContainer>
  );
};

export default SuperAdminDashboard;