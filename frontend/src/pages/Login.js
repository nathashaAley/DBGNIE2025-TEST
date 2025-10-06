import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import LoginForm from '../components/LoginForm';
import AuthService from '../services/auth';

const Login = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect if already authenticated
    if (AuthService.isAuthenticated()) {
      navigate('/dashboard');
    }
  }, [navigate]);

  const handleLoginSuccess = (user) => {
    // All users go to the same /dashboard route
    // The Dashboard component will render the appropriate dashboard based on role
    navigate('/dashboard');
  };

  return <LoginForm onLoginSuccess={handleLoginSuccess} />;
};

export default Login;