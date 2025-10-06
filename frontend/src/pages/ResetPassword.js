import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import styled from 'styled-components';
import { toast } from 'react-toastify';
import AuthService from '../services/auth';

const ResetContainer = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  padding: 20px;
`;

const ResetCard = styled.div`
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06);
  border: 1px solid #e2e8f0;
  padding: 48px;
  width: 100%;
  max-width: 420px;
  position: relative;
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

const ResetButton = styled.button`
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

const BackToLogin = styled.a`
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

const SuccessMessage = styled.div`
  display: flex;
  align-items: center;
  color: #059669;
  font-size: 14px;
  margin-bottom: 16px;
  padding: 12px;
  background: #ecfdf5;
  border-radius: 8px;
  border: 1px solid #d1fae5;
  
  svg {
    margin-right: 8px;
  }
`;

const ErrorCard = styled.div`
  text-align: center;
  color: #dc2626;
  
  h2 {
    margin: 0 0 8px 0;
    font-size: 18px;
  }
  
  p {
    margin: 0;
    color: #6b7280;
  }
`;

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [tokenError, setTokenError] = useState('');
  
  const token = searchParams.get('token');
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm();

  useEffect(() => {
    if (!token) {
      setTokenError('Invalid or missing reset token.');
    }
  }, [token]);

  const onSubmit = async (data) => {
    if (!token) return;
    
    setIsLoading(true);
    
    try {
      const result = await AuthService.resetPassword(token, data.password, data.confirmPassword);
      
      if (result.success) {
        setIsSuccess(true);
        toast.success(result.message);
        
        // Redirect to login after 3 seconds
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (tokenError) {
    return (
      <ResetContainer>
        <ResetCard>
          <Logo>
            <h1>DB Monitoring Tool</h1>
          </Logo>
          <ErrorCard>
            <h2>Invalid Reset Link</h2>
            <p>The password reset link is invalid or has expired.</p>
            <BackToLogin href="/login">
              Back to Login
            </BackToLogin>
          </ErrorCard>
        </ResetCard>
      </ResetContainer>
    );
  }

  return (
    <ResetContainer>
      <ResetCard>
        <Logo>
          <h1>DB Monitoring Tool</h1>
          <p>Reset your password</p>
        </Logo>
        
        {isSuccess && (
          <SuccessMessage>
            <CheckCircle size={20} />
            Password reset successful! Redirecting to login...
          </SuccessMessage>
        )}
        
        {!isSuccess && (
          <form onSubmit={handleSubmit(onSubmit)}>
            <FormGroup>
              <Label htmlFor="password">New Password</Label>
              <InputContainer>
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your new password"
                  error={errors.password}
                  {...register('password', {
                    required: 'Password is required',
                    minLength: {
                      value: 8,
                      message: 'Password must be at least 8 characters',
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

            <FormGroup>
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <InputContainer>
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm your new password"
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

            <ResetButton type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Resetting...
                </>
              ) : (
                'Reset Password'
              )}
            </ResetButton>
          </form>
        )}

        <BackToLogin href="/login">
          Back to Login
        </BackToLogin>
      </ResetCard>
    </ResetContainer>
  );
};

export default ResetPassword;