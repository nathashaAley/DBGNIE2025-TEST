import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, Mail, Lock, AlertCircle, Loader2, User, Phone, Database, Server, HardDrive, Activity } from 'lucide-react';
import styled, { keyframes } from 'styled-components';
import { toast } from 'react-toastify';
import AuthService from '../services/auth';
import ForgotPasswordModal from './ForgotPasswordModal';
import gbLogo from '../assets/GBlogo.png';

// Keyframe Animations
const float = keyframes`
  0%, 100% { transform: translateY(0px) translateX(0px); }
  25% { transform: translateY(-20px) translateX(10px); }
  50% { transform: translateY(-10px) translateX(-10px); }
  75% { transform: translateY(-15px) translateX(5px); }
`;

const pulse = keyframes`
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50% { opacity: 0.8; transform: scale(1.05); }
`;

const dataFlow = keyframes`
  0% { transform: translateY(0) translateX(0); opacity: 0; }
  10% { opacity: 0.5; }
  90% { opacity: 0.5; }
  100% { transform: translateY(-100vh) translateX(50px); opacity: 0; }
`;

const slideInFromRight = keyframes`
  from {
    opacity: 0;
    transform: translateX(100px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
`;

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const glow = keyframes`
  0%, 100% { box-shadow: 0 0 20px rgba(59, 130, 246, 0.3); }
  50% { box-shadow: 0 0 30px rgba(59, 130, 246, 0.6); }
`;

const rotate = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`;

// Styled Components
const LoginContainer = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e0f2fe 0%, #dbeafe 25%, #e0e7ff 50%, #ede9fe 75%, #fae8ff 100%);
  padding: 20px;
  position: relative;
  overflow: hidden;

  /* Animated gradient background */
  &::before {
    content: '';
    position: absolute;
    top: -50%;
    left: -50%;
    width: 200%;
    height: 200%;
    background: radial-gradient(circle, rgba(59, 130, 246, 0.08) 0%, transparent 70%);
    animation: ${rotate} 30s linear infinite;
  }

  /* Database server icons floating */
  &::after {
    content: '';
    position: absolute;
    width: 100%;
    height: 100%;
    background-image:
      radial-gradient(circle, rgba(59, 130, 246, 0.04) 1px, transparent 1px),
      radial-gradient(circle, rgba(139, 92, 246, 0.04) 1px, transparent 1px);
    background-size: 50px 50px, 75px 75px;
    background-position: 0 0, 25px 25px;
    animation: ${float} 20s ease-in-out infinite;
  }
`;

const AnimatedBackground = styled.div`
  position: absolute;
  width: 100%;
  height: 100%;
  top: 0;
  left: 0;
  overflow: hidden;
  z-index: 0;
`;

const FloatingDatabase = styled.div`
  position: absolute;
  color: rgba(59, 130, 246, 0.25);
  animation: ${float} ${props => props.duration || '15s'} ease-in-out infinite;
  animation-delay: ${props => props.delay || '0s'};
  font-size: ${props => props.size || '40px'};
  top: ${props => props.top || '20%'};
  left: ${props => props.left || '10%'};
`;

const DataFlowLine = styled.div`
  position: absolute;
  width: 2px;
  height: 100px;
  background: linear-gradient(to bottom, transparent, rgba(59, 130, 246, 0.4), transparent);
  animation: ${dataFlow} ${props => props.duration || '8s'} linear infinite;
  animation-delay: ${props => props.delay || '0s'};
  left: ${props => props.left || '20%'};
  bottom: 0;

  &::before {
    content: '';
    position: absolute;
    width: 8px;
    height: 8px;
    background: rgba(59, 130, 246, 0.6);
    border-radius: 50%;
    top: 0;
    left: -3px;
    box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);
  }
`;

const ServerIcon = styled.div`
  position: absolute;
  color: rgba(139, 92, 246, 0.3);
  animation: ${pulse} ${props => props.duration || '4s'} ease-in-out infinite;
  animation-delay: ${props => props.delay || '0s'};
  top: ${props => props.top || '30%'};
  right: ${props => props.right || '15%'};
  font-size: ${props => props.size || '50px'};
`;

const LoginCard = styled.div`
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  border: 1px solid rgba(0, 0, 0, 0.06);
  padding: 28px;
  width: 100%;
  max-width: 440px;
  height: 500px;
  position: relative;
  z-index: 1;
  animation: ${fadeIn} 0.8s ease-out;
  display: flex;
  flex-direction: column;
`;

const Logo = styled.div`
  text-align: center;
  margin-bottom: 20px;

  .logo-image {
    width: 120px;
    height: auto;
    margin: 0 auto 12px;
    display: block;
    transition: transform 0.3s ease, filter 0.3s ease;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.1));

    &:hover {
      transform: scale(1.05) rotateY(5deg);
      filter: drop-shadow(0 8px 20px rgba(59, 130, 246, 0.3));
    }
  }

  h1 {
    color: #0f172a;
    font-size: 22px;
    font-weight: 700;
    margin: 0 0 4px 0;
    font-family: 'Inter', sans-serif;
    letter-spacing: -0.5px;
    background: linear-gradient(135deg, #0f172a 0%, #3b82f6 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  p {
    color: #64748b;
    font-size: 13px;
    margin: 0;
    font-weight: 500;
  }
`;

const FormGroup = styled.div`
  margin-bottom: 14px;
  position: relative;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 6px;
  color: #1e293b;
  font-weight: 600;
  font-size: 13px;
  letter-spacing: -0.2px;
  display: flex;
  align-items: center;
  gap: 4px;

  svg {
    width: 14px;
    height: 14px;
    color: #3b82f6;
  }
`;

const InputContainer = styled.div`
  position: relative;
  display: flex;
  align-items: center;

  &:focus-within ${() => InputIcon} {
    color: #3b82f6;
  }
`;

const Input = styled.input`
  width: 100%;
  padding: 9px 12px 9px 38px;
  border: 2px solid ${props => props.error ? '#dc2626' : '#e2e8f0'};
  border-radius: 10px;
  font-size: 14px;
  transition: all 0.3s ease;
  font-family: 'Inter', sans-serif;
  background-color: white;
  color: #0f172a;

  &:hover {
    border-color: ${props => props.error ? '#dc2626' : '#cbd5e1'};
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }

  &:focus {
    outline: none;
    border-color: ${props => props.error ? '#dc2626' : '#3b82f6'};
    box-shadow: 0 0 0 3px ${props => props.error ? 'rgba(220, 38, 38, 0.1)' : 'rgba(59, 130, 246, 0.15)'};
    transform: translateY(-1px);
  }

  &::placeholder {
    color: #cbd5e1;
  }
`;

const InputIcon = styled.div`
  position: absolute;
  left: 12px;
  z-index: 1;
  color: #94a3b8;
  transition: all 0.3s ease;
  pointer-events: none;
  display: flex;
  align-items: center;

  svg {
    width: 18px;
    height: 18px;
  }
`;

const PasswordToggle = styled.button`
  position: absolute;
  right: 10px;
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  transition: all 0.3s ease;
  padding: 4px;
  z-index: 2;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;

  svg {
    width: 18px;
    height: 18px;
  }

  &:hover {
    color: #3b82f6;
    background: rgba(59, 130, 246, 0.1);
    transform: scale(1.1);
  }
`;

const ErrorMessage = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  color: #dc2626;
  font-size: 12px;
  font-weight: 500;
  margin-top: 6px;
  padding: 6px 10px;
  background: linear-gradient(135deg, #fef2f2, #fee2e2);
  border: 1.5px solid #fca5a5;
  border-radius: 8px;
  animation: ${slideInFromRight} 0.3s ease-out;

  svg {
    flex-shrink: 0;
    color: #ef4444;
  }
`;

const LoginButton = styled.button`
  width: 100%;
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 50%, #1d4ed8 100%);
  color: white;
  border: none;
  padding: 11px 20px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.4s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  box-shadow: 0 3px 10px rgba(59, 130, 246, 0.3);
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 100%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
    transition: left 0.6s ease;
  }

  &:hover::before {
    left: 100%;
  }

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(59, 130, 246, 0.5);
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 50%, #1e40af 100%);
  }

  &:active:not(:disabled) {
    transform: translateY(0);
    box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
  }

  &:disabled {
    opacity: 0.7;
    cursor: not-allowed;
    transform: none;
  }

  .animate-spin {
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

const ForgotPassword = styled.a`
  display: block;
  text-align: center;
  color: #3b82f6;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  margin-top: 14px;
  transition: all 0.3s ease;
  cursor: pointer;
  position: relative;
  padding: 2px 0;

  &::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 0;
    height: 2px;
    background: #3b82f6;
    transition: width 0.3s ease;
  }

  &:hover {
    color: #2563eb;

    &::after {
      width: 100%;
    }
  }
`;

const RememberMe = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;

  input[type="checkbox"] {
    width: 18px;
    height: 18px;
    cursor: pointer;
    accent-color: #3b82f6;
    margin: 0;
  }

  label {
    color: #475569;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    user-select: none;
    margin: 0;
  }
`;

const TabContainer = styled.div`
  display: flex;
  margin-bottom: 18px;
  background: #f1f5f9;
  border-radius: 10px;
  padding: 3px;
  gap: 3px;
`;

const Tab = styled.button`
  flex: 1;
  padding: 9px 16px;
  background: ${props => props.active ? 'white' : 'transparent'};
  border: none;
  border-radius: 8px;
  color: ${props => props.active ? '#3b82f6' : '#64748b'};
  font-weight: ${props => props.active ? '600' : '500'};
  font-size: 14px;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
  font-family: 'Inter', sans-serif;
  box-shadow: ${props => props.active ? '0 1px 4px rgba(59, 130, 246, 0.15)' : 'none'};

  &:hover {
    color: #3b82f6;
    background: ${props => props.active ? 'white' : 'rgba(59, 130, 246, 0.05)'};
  }
`;

const FormRow = styled.div`
  display: flex;
  gap: 12px;

  ${FormGroup} {
    flex: 1;
  }
`;

const FormWrapper = styled.form`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
`;

const ScrollableFormContent = styled.div`
  overflow-y: auto;
  overflow-x: hidden;
  flex: 1;
  min-height: 0;
  padding-right: 6px;
  margin-right: -2px;

  /* Custom scrollbar styling */
  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
    border-radius: 10px;
  }

  &::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 10px;

    &:hover {
      background: #94a3b8;
    }
  }
`;

const Select = styled.select`
  width: 100%;
  padding: 9px 12px 9px 38px;
  border: 2px solid ${props => props.error ? '#dc2626' : '#e2e8f0'};
  border-radius: 10px;
  font-size: 14px;
  transition: all 0.3s ease;
  font-family: 'Inter', sans-serif;
  background-color: white;
  color: #0f172a;
  cursor: pointer;

  &:hover {
    border-color: ${props => props.error ? '#dc2626' : '#cbd5e1'};
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }

  &:focus {
    outline: none;
    border-color: ${props => props.error ? '#dc2626' : '#3b82f6'};
    box-shadow: 0 0 0 3px ${props => props.error ? 'rgba(220, 38, 38, 0.1)' : 'rgba(59, 130, 246, 0.15)'};
    transform: translateY(-1px);
  }
`;

const LoginForm = ({ onLoginSuccess }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isSignup, setIsSignup] = useState(false);
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    reset,
    watch,
  } = useForm();

  const onSubmit = async (data) => {
    setIsLoading(true);

    try {
      let result;

      if (isSignup) {
        // Handle signup - create pending registration request
        const signupData = {
          username: data.username,
          email: data.email,
          password: data.password,
          password_confirm: data.confirmPassword,
          first_name: data.firstName,
          last_name: data.lastName,
          role: data.role || 'user',
          department: 'DEFAULT', // Auto-set default client for all users
          phone: data.phone || '',
        };

        result = await AuthService.requestRegistration(signupData);

        if (result.success) {
          toast.success(result.message);
          // Reset form and switch to login tab
          reset();
          setIsSignup(false);
        } else {
          toast.error(result.message);

          // Handle specific field errors
          if (result.errors) {
            Object.keys(result.errors).forEach(field => {
              if (result.errors[field]) {
                setError(field, { message: result.errors[field][0] });
              }
            });
          }
        }
      } else {
        // Handle login
        result = await AuthService.login(data.email, data.password);

        if (result.success) {
          toast.success(result.message || 'Login successful!');
          if (onLoginSuccess) {
            onLoginSuccess(result.user);
          }
        } else {
          toast.error(result.message);

          // Handle specific field errors
          if (result.errors) {
            Object.keys(result.errors).forEach(field => {
              if (result.errors[field]) {
                setError(field, { message: result.errors[field][0] });
              }
            });
          }
        }
      }
    } catch (error) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTabChange = (signup) => {
    setIsSignup(signup);
    reset();
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  return (
    <LoginContainer>
      {/* Animated Background Elements */}
      <AnimatedBackground>
        {/* Floating Database Icons */}
        <FloatingDatabase top="15%" left="8%" size="50px" duration="12s" delay="0s">
          <Database />
        </FloatingDatabase>
        <FloatingDatabase top="70%" left="12%" size="40px" duration="15s" delay="2s">
          <Database />
        </FloatingDatabase>
        <FloatingDatabase top="25%" left="85%" size="45px" duration="14s" delay="1s">
          <HardDrive />
        </FloatingDatabase>
        <FloatingDatabase top="80%" left="80%" size="35px" duration="13s" delay="3s">
          <HardDrive />
        </FloatingDatabase>

        {/* Server Icons */}
        <ServerIcon top="10%" right="10%" size="55px" duration="5s" delay="0s">
          <Server />
        </ServerIcon>
        <ServerIcon top="60%" right="8%" size="45px" duration="6s" delay="1.5s">
          <Server />
        </ServerIcon>
        <ServerIcon top="35%" right="18%" size="38px" duration="4.5s" delay="0.5s">
          <Activity />
        </ServerIcon>
      </AnimatedBackground>

      <LoginCard isSignup={isSignup}>
        <Logo>
          <img src={gbLogo} alt="GapBlue Software Labs" className="logo-image" />
          <h1>DB Monitoring Tool</h1>
          <p>{isSignup ? 'Create your account' : 'Sign in to your account'}</p>
        </Logo>

        <TabContainer>
          <Tab active={!isSignup} onClick={() => handleTabChange(false)}>
            Sign In
          </Tab>
          <Tab active={isSignup} onClick={() => handleTabChange(true)}>
            Sign Up
          </Tab>
        </TabContainer>

        <FormWrapper onSubmit={handleSubmit(onSubmit)}>
          <ScrollableFormContent>
          {isSignup && (
            <>
              <FormRow>
                <FormGroup>
                  <Label htmlFor="firstName">
                    <User size={16} />
                    First Name
                  </Label>
                  <InputContainer>
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="Enter your first name"
                      error={errors.firstName}
                      {...register('firstName', {
                        required: 'First name is required',
                        minLength: {
                          value: 2,
                          message: 'First name must be at least 2 characters',
                        },
                      })}
                    />
                    <InputIcon>
                      <User size={20} />
                    </InputIcon>
                  </InputContainer>
                  {errors.firstName && (
                    <ErrorMessage>
                      <AlertCircle size={14} />
                      {errors.firstName.message}
                    </ErrorMessage>
                  )}
                </FormGroup>

                <FormGroup>
                  <Label htmlFor="lastName">
                    <User size={16} />
                    Last Name
                  </Label>
                  <InputContainer>
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Enter your last name"
                      error={errors.lastName}
                      {...register('lastName', {
                        required: 'Last name is required',
                      })}
                    />
                    <InputIcon>
                      <User size={20} />
                    </InputIcon>
                  </InputContainer>
                  {errors.lastName && (
                    <ErrorMessage>
                      <AlertCircle size={14} />
                      {errors.lastName.message}
                    </ErrorMessage>
                  )}
                </FormGroup>
              </FormRow>

              <FormGroup>
                <Label htmlFor="username">
                  <User size={16} />
                  Username
                </Label>
                <InputContainer>
                  <Input
                    id="username"
                    type="text"
                    placeholder="Choose a username"
                    error={errors.username}
                    {...register('username', {
                      required: 'Username is required',
                      minLength: {
                        value: 3,
                        message: 'Username must be at least 3 characters',
                      },
                    })}
                  />
                  <InputIcon>
                    <User size={20} />
                  </InputIcon>
                </InputContainer>
                {errors.username && (
                  <ErrorMessage>
                    <AlertCircle size={14} />
                    {errors.username.message}
                  </ErrorMessage>
                )}
              </FormGroup>
            </>
          )}

          <FormGroup>
            <Label htmlFor="email">
              <Mail size={16} />
              Email Address
            </Label>
            <InputContainer>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                error={errors.email}
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Please enter a valid email address',
                  },
                })}
              />
              <InputIcon>
                <Mail size={20} />
              </InputIcon>
            </InputContainer>
            {errors.email && (
              <ErrorMessage>
                <AlertCircle size={14} />
                {errors.email.message}
              </ErrorMessage>
            )}
          </FormGroup>

          <FormGroup>
            <Label htmlFor="password">
              <Lock size={16} />
              Password
            </Label>
            <InputContainer>
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                error={errors.password}
                {...register('password', {
                  required: 'Password is required',
                  minLength: {
                    value: 6,
                    message: 'Password must be at least 6 characters',
                  },
                })}
              />
              <InputIcon>
                <Lock size={20} />
              </InputIcon>
              <PasswordToggle
                type="button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </PasswordToggle>
            </InputContainer>
            {errors.password && (
              <ErrorMessage>
                <AlertCircle size={14} />
                {errors.password.message}
              </ErrorMessage>
            )}
          </FormGroup>

          {isSignup && (
            <>
              <FormGroup>
                <Label htmlFor="confirmPassword">
                  <Lock size={16} />
                  Confirm Password
                </Label>
                <InputContainer>
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm your password"
                    error={errors.confirmPassword}
                    {...register('confirmPassword', {
                      required: 'Please confirm your password',
                      validate: (value) => {
                        if (value !== watch('password')) {
                          return 'Passwords do not match';
                        }
                      },
                    })}
                  />
                  <InputIcon>
                    <Lock size={20} />
                  </InputIcon>
                  <PasswordToggle
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </PasswordToggle>
                </InputContainer>
                {errors.confirmPassword && (
                  <ErrorMessage>
                    <AlertCircle size={14} />
                    {errors.confirmPassword.message}
                  </ErrorMessage>
                )}
              </FormGroup>

              <FormRow>
                <FormGroup>
                  <Label htmlFor="role">
                    <Database size={16} />
                    Role
                  </Label>
                  <InputContainer>
                    <Select
                      id="role"
                      error={errors.role}
                      {...register('role', {
                        required: 'Please select a role',
                      })}
                    >
                      <option value="">Select your role</option>
                      <option value="user">User</option>
                      <option value="dba">Database Administrator</option>
                    </Select>
                    <InputIcon>
                      <Database size={20} />
                    </InputIcon>
                  </InputContainer>
                  {errors.role && (
                    <ErrorMessage>
                      <AlertCircle size={14} />
                      {errors.role.message}
                    </ErrorMessage>
                  )}
                </FormGroup>
              </FormRow>

              <FormGroup>
                <Label htmlFor="phone">
                  <Phone size={16} />
                  Phone Number
                </Label>
                <InputContainer>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="Your phone number"
                    error={errors.phone}
                    {...register('phone')}
                  />
                  <InputIcon>
                    <Phone size={20} />
                  </InputIcon>
                </InputContainer>
                {errors.phone && (
                  <ErrorMessage>
                    <AlertCircle size={14} />
                    {errors.phone.message}
                  </ErrorMessage>
                )}
              </FormGroup>
            </>
          )}

          {!isSignup && (
            <RememberMe>
              <input
                type="checkbox"
                id="remember"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <label htmlFor="remember">Remember me</label>
            </RememberMe>
          )}

          <LoginButton type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                {isSignup ? 'Creating account...' : 'Signing in...'}
              </>
            ) : (
              isSignup ? 'Create Account' : 'Sign In'
            )}
          </LoginButton>

          {!isSignup && (
            <ForgotPassword onClick={(e) => {
              e.preventDefault();
              setShowForgotPasswordModal(true);
            }}>
              Forgot your password?
            </ForgotPassword>
          )}
          </ScrollableFormContent>
        </FormWrapper>
      </LoginCard>

      <ForgotPasswordModal
        isOpen={showForgotPasswordModal}
        onClose={() => setShowForgotPasswordModal(false)}
      />
    </LoginContainer>
  );
};

export default LoginForm;
