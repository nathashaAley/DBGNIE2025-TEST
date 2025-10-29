import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, Mail, Lock, AlertCircle, Loader2, User, Phone, Building } from 'lucide-react';
import styled from 'styled-components';
import { toast } from 'react-toastify';
import AuthService from '../services/auth';
import ForgotPasswordModal from './ForgotPasswordModal';

const LoginContainer = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  padding: 20px;
`;

const LoginCard = styled.div`
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06);
  border: 1px solid #e2e8f0;
  padding: 48px;
  width: 100%;
  max-width: 420px;
  position: relative;
  
  ${props => props.isSignup && `
    max-width: 480px;
  `}
`;

const Logo = styled.div`
  text-align: center;
  margin-bottom: 32px;
  
  h1 {
    color: #1a202c;
    font-size: 24px;
    font-weight: 600;
    margin: 0;
    font-family: 'Inter', sans-serif;
    letter-spacing: -0.025em;
  }
  
  p {
    color: #64748b;
    font-size: 14px;
    margin: 8px 0 0 0;
    font-weight: 400;
  }
`;

const FormGroup = styled.div`
  margin-bottom: 24px;
  position: relative;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 6px;
  color: #374151;
  font-weight: 500;
  font-size: 14px;
`;

const InputContainer = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

const Input = styled.input`
  width: 100%;
  padding: 12px 16px;
  padding-left: 44px;
  border: 1px solid ${props => props.error ? '#dc2626' : '#d1d5db'};
  border-radius: 8px;
  font-size: 14px;
  transition: all 0.2s;
  font-family: 'Inter', sans-serif;
  background-color: white;
  
  &:focus {
    outline: none;
    border-color: ${props => props.error ? '#dc2626' : '#3b82f6'};
    box-shadow: 0 0 0 3px ${props => props.error ? 'rgba(220, 38, 38, 0.1)' : 'rgba(59, 130, 246, 0.1)'};
  }
  
  &::placeholder {
    color: #9ca3af;
  }
`;

const InputIcon = styled.div`
  position: absolute;
  left: 14px;
  z-index: 1;
  color: #9ca3af;
  transition: color 0.2s;
  
  ${Input}:focus + & {
    color: #3b82f6;
  }
`;

const PasswordToggle = styled.button`
  position: absolute;
  right: 14px;
  background: none;
  border: none;
  cursor: pointer;
  color: #9ca3af;
  transition: color 0.2s;
  padding: 0;
  z-index: 2;
  
  &:hover {
    color: #3b82f6;
  }
`;

const ErrorMessage = styled.div`
  display: flex;
  align-items: center;
  color: #dc2626;
  font-size: 12px;
  margin-top: 6px;
  
  svg {
    margin-right: 6px;
  }
`;

const LoginButton = styled.button`
  width: 100%;
  background: #3b82f6;
  color: white;
  border: none;
  padding: 12px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-family: 'Inter', sans-serif;
  
  &:hover:not(:disabled) {
    background: #2563eb;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  }
  
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const ForgotPassword = styled.a`
  display: block;
  text-align: center;
  color: #3b82f6;
  text-decoration: none;
  font-size: 14px;
  margin-top: 16px;
  
  &:hover {
    text-decoration: underline;
  }
`;

const RememberMe = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: 24px;
  
  input[type="checkbox"] {
    margin-right: 8px;
    transform: scale(1.1);
  }
  
  label {
    color: #374151;
    font-size: 14px;
    cursor: pointer;
    margin: 0;
  }
`;

const TabContainer = styled.div`
  display: flex;
  margin-bottom: 32px;
  border-bottom: 1px solid #e5e7eb;
`;

const Tab = styled.button`
  flex: 1;
  padding: 12px 16px;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  color: ${props => props.active ? '#3b82f6' : '#6b7280'};
  font-weight: ${props => props.active ? '600' : '400'};
  cursor: pointer;
  transition: all 0.2s;
  
  ${props => props.active && `
    border-bottom-color: #3b82f6;
    color: #3b82f6;
  `}
  
  &:hover {
    color: #3b82f6;
  }
`;

const FormRow = styled.div`
  display: flex;
  gap: 16px;
  
  ${FormGroup} {
    flex: 1;
  }
`;

const Select = styled.select`
  width: 100%;
  padding: 12px 16px;
  padding-left: 44px;
  border: 1px solid ${props => props.error ? '#dc2626' : '#d1d5db'};
  border-radius: 8px;
  font-size: 14px;
  transition: all 0.2s;
  font-family: 'Inter', sans-serif;
  background-color: white;
  
  &:focus {
    outline: none;
    border-color: ${props => props.error ? '#dc2626' : '#3b82f6'};
    box-shadow: 0 0 0 3px ${props => props.error ? 'rgba(220, 38, 38, 0.1)' : 'rgba(59, 130, 246, 0.1)'};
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
          department: data.department || '',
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
      <LoginCard isSignup={isSignup}>
        <Logo>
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
        
        <form onSubmit={handleSubmit(onSubmit)}>
          {isSignup && (
            <>
              <FormRow>
                <FormGroup>
                  <Label htmlFor="firstName">First Name</Label>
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
                      <User size={18} />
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
                  <Label htmlFor="lastName">Last Name</Label>
                  <InputContainer>
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Enter your last name"
                      error={errors.lastName}
                      {...register('lastName', {
                        required: 'Last name is required',
                        minLength: {
                          value: 2,
                          message: 'Last name must be at least 2 characters',
                        },
                      })}
                    />
                    <InputIcon>
                      <User size={18} />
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
                <Label htmlFor="username">Username</Label>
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
                    <User size={18} />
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
            <Label htmlFor="email">Email Address</Label>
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
                <Mail size={18} />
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
            <Label htmlFor="password">Password</Label>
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
                <Lock size={18} />
              </InputIcon>
              <PasswordToggle
                type="button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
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
                <Label htmlFor="confirmPassword">Confirm Password</Label>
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
                    <Lock size={18} />
                  </InputIcon>
                  <PasswordToggle
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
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
                  <Label htmlFor="role">Role</Label>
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
                      <User size={18} />
                    </InputIcon>
                  </InputContainer>
                  {errors.role && (
                    <ErrorMessage>
                      <AlertCircle size={14} />
                      {errors.role.message}
                    </ErrorMessage>
                  )}
                </FormGroup>

                <FormGroup>
                  <Label htmlFor="department">Client</Label>
                  <InputContainer>
                    <Input
                      id="department"
                      type="text"
                      placeholder="Your client name"
                      error={errors.department}
                      {...register('department')}
                    />
                    <InputIcon>
                      <Building size={18} />
                    </InputIcon>
                  </InputContainer>
                  {errors.department && (
                    <ErrorMessage>
                      <AlertCircle size={14} />
                      {errors.department.message}
                    </ErrorMessage>
                  )}
                </FormGroup>
              </FormRow>

              <FormGroup>
                <Label htmlFor="phone">Phone Number</Label>
                <InputContainer>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="Your phone number"
                    error={errors.phone}
                    {...register('phone')}
                  />
                  <InputIcon>
                    <Phone size={18} />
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
                <Loader2 size={18} className="animate-spin" />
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
        </form>
      </LoginCard>
      
      <ForgotPasswordModal 
        isOpen={showForgotPasswordModal}
        onClose={() => setShowForgotPasswordModal(false)}
      />
    </LoginContainer>
  );
};

export default LoginForm;