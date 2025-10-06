import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Mail, X, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import styled from 'styled-components';
import { toast } from 'react-toastify';
import AuthService from '../services/auth';

const ModalOverlay = styled.div`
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
  padding: 20px;
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 12px;
  padding: 32px;
  width: 100%;
  max-width: 400px;
  position: relative;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
`;

const CloseButton = styled.button`
  position: absolute;
  top: 16px;
  right: 16px;
  background: none;
  border: none;
  cursor: pointer;
  color: #6b7280;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.2s;
  
  &:hover {
    color: #374151;
    background: #f3f4f6;
  }
`;

const ModalTitle = styled.h2`
  color: #1f2937;
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 8px 0;
  text-align: center;
`;

const ModalDescription = styled.p`
  color: #6b7280;
  font-size: 14px;
  margin: 0 0 24px 0;
  text-align: center;
  line-height: 1.5;
`;

const FormGroup = styled.div`
  margin-bottom: 20px;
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

const SubmitButton = styled.button`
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
  }
  
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const SuccessMessage = styled.div`
  display: flex;
  align-items: center;
  color: #059669;
  font-size: 14px;
  margin-top: 16px;
  padding: 12px;
  background: #ecfdf5;
  border-radius: 8px;
  border: 1px solid #d1fae5;
  
  svg {
    margin-right: 8px;
  }
`;

const ForgotPasswordModal = ({ isOpen, onClose }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm();

  const onSubmit = async (data) => {
    setIsLoading(true);
    
    try {
      const result = await AuthService.forgotPassword(data.email);
      
      if (result.success) {
        setIsSuccess(true);
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    reset();
    setIsSuccess(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <ModalOverlay onClick={handleClose}>
      <ModalContent onClick={(e) => e.stopPropagation()}>
        <CloseButton onClick={handleClose}>
          <X size={20} />
        </CloseButton>
        
        <ModalTitle>Forgot Password</ModalTitle>
        <ModalDescription>
          Enter your email address and we'll send you a link to reset your password.
        </ModalDescription>
        
        {!isSuccess ? (
          <form onSubmit={handleSubmit(onSubmit)}>
            <FormGroup>
              <Label htmlFor="email">Email Address</Label>
              <InputContainer>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email address"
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

            <SubmitButton type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Sending...
                </>
              ) : (
                'Send Reset Link'
              )}
            </SubmitButton>
          </form>
        ) : (
          <SuccessMessage>
            <CheckCircle size={20} />
            Password reset link sent! Please check your email.
          </SuccessMessage>
        )}
      </ModalContent>
    </ModalOverlay>
  );
};

export default ForgotPasswordModal;