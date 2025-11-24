
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import styled from 'styled-components';
import api from '../services/api';
import PackageCard from './PackageCard';
import ViewsCard from './ViewsCard';
import ModuleFileExport from './ModuleFileExport';
import InactiveSessionCard from './InactiveSessionCard';
import CpuUtilizationChart from './developer/CpuUtilizationChart';
import {
  Database, Activity, Server, AlertTriangle, BarChart3, Settings,
  CheckCircle, LogOut, RotateCw, Search, User, Bell, ChevronDown,
  Shield, TrendingUp, Menu, X, Home, FileText, Archive, Upload, Package, Eye, Download, Layers, Bot,
  Play, FileCog, UserPlus, UserX, ClipboardCheck
} from 'lucide-react';
import gbLogo from '../assets/GBlogo.png';
import ConcurrentSessionIndicator from './ConcurrentSessionIndicator';

const DashboardContainer = styled.div`
  min-height: 100vh;
  background: #f8fafc;

  /* Animation for countdown spinner */
  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  /* Animation for loading dots */
  @keyframes pulse-dot {
    0%, 80%, 100% {
      opacity: 0.3;
      transform: scale(1);
    }
    40% {
      opacity: 1;
      transform: scale(1.1);
    }
  }
`;

const Header = styled.header`
    background: #ffffff;
    border-bottom: 1px solid #e5e7eb;
    padding: 8px 40px 8px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    transition: all 0.2s ease;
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

    .icon {
      width: 36px;
      height: 36px;
      background: linear-gradient(135deg, #6366f1, #4f46e5);
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      box-shadow: 0 2px 8px rgba(99, 102, 241, 0.2);
    }

    .brand {
      .name {
        color: #111827;
        font-size: 16px;
        font-weight: 700;
        margin: 0;
        line-height: 1.2;
        letter-spacing: -0.02em;
      }

      .tagline {
        color: #6b7280;
        font-size: 11px;
        margin: 2px 0 0 0;
        font-weight: 500;
      }
    }
  `;

const NavigationSection = styled.div`
    background: #ffffff;
    border-bottom: 1px solid #e5e7eb;
    padding: 0 40px;
  `;

const Navigation = styled.nav`
    display: flex;
    align-items: center;
    gap: 4px;
    max-width: 1400px;
    margin: 0 auto;

    .nav-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 16px 20px;
      color: #6b7280;
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
      border-bottom: 2px solid transparent;
      position: relative;

      &:hover {
        color: #111827;
        background: #f9fafb;
      }

      &.active {
        color: #6366f1;
        border-bottom-color: #6366f1;
        background: linear-gradient(180deg, transparent, #eef2ff);
      }

      .icon {
        width: 18px;
        height: 18px;
        transition: color 0.2s ease;
      }
    }
  `;

const HeaderRight = styled.div`
    display: flex;
    align-items: center;
    gap: 20px;
  `;

const SearchBox = styled.div`
    position: relative;

    input {
      width: 320px;
      padding: 10px 14px 10px 40px;
      border: 1.5px solid #e5e7eb;
      border-radius: 12px;
      font-size: 14px;
      background: #f9fafb;
      transition: all 0.2s ease;
      font-weight: 400;

      &:focus {
        outline: none;
        border-color: #6366f1;
        background: white;
        box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.08);
      }

      &::placeholder {
        color: #9ca3af;
      }
    }

    .search-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: #6b7280;
      width: 18px;
      height: 18px;
    }
  `;

const ActionButton = styled.button`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    background: ${props => props.variant === 'primary' ? '#3b82f6' : 'white'};
    color: ${props => props.variant === 'primary' ? 'white' : '#475569'};
    border: 1px solid ${props => props.variant === 'primary' ? '#3b82f6' : '#e2e8f0'};
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;

    &:hover {
      background: ${props => props.variant === 'primary' ? '#2563eb' : '#f8fafc'};
      transform: translateY(-1px);
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }
  `;

const UserMenuContainer = styled.div`
    position: relative;
  `;

const UserMenuButton = styled.button`
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    background: white;
    border: 1.5px solid #e5e7eb;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s ease;

    &:hover {
      border-color: #6366f1;
      background: #f9fafb;
      transform: translateY(-1px);
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.06);
    }

    .avatar {
      width: 36px;
      height: 36px;
      background: linear-gradient(135deg, #6366f1, #4f46e5);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 600;
      font-size: 14px;
      box-shadow: 0 2px 6px rgba(99, 102, 241, 0.2);
    }

    .user-info {
      text-align: left;

      .name {
        color: #111827;
        font-size: 14px;
        font-weight: 600;
        margin: 0;
      }

      .role {
        color: #6b7280;
        font-size: 12px;
        margin: 0;
      }
    }

    .chevron {
      color: #9ca3af;
      transition: transform 0.2s ease;
      transform: ${props => props.isOpen ? 'rotate(180deg)' : 'rotate(0deg)'};
    }
  `;

const UserDropdown = styled.div`
    position: absolute;
    top: 100%;
    right: 0;
    margin-top: 10px;
    background: white;
    border: 1.5px solid #e5e7eb;
    border-radius: 14px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
    overflow: hidden;
    z-index: 1000;
    min-width: 220px;

    .dropdown-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      color: #111827;
      font-size: 14px;
      font-weight: 500;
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

const MainContent = styled.main`
    padding: ${props => props.$isFullWidth ? '0' : '32px'};
    max-width: ${props => props.$isFullWidth ? 'none' : '1400px'};
    margin: 0 auto;
  `;

const PageHeader = styled.div`
    margin-bottom: 40px;
    text-align: center;

    .title {
      color: #0f172a;
      font-size: 36px;
      font-weight: 900;
      margin: 0 0 12px 0;
      letter-spacing: -0.025em;
    }

    .subtitle {
      color: #64748b;
      font-size: 18px;
      margin: 0;
      font-weight: 500;
      max-width: 600px;
      margin-left: auto;
      margin-right: auto;
      line-height: 1.6;
    }
  `;

const StatsGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 24px;
    margin-bottom: 40px;
  `;

const StatCard = styled.div`
    background: white;
    border-radius: 16px;
    padding: 32px;
    cursor: ${props => props.clickable ? 'pointer' : 'default'};
    transition: all 0.2s ease;
    
    ${props => props.clickable && `
      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
      }
    `}
    border: 1px solid #f1f5f9;
    transition: all 0.3s ease;
    position: relative;
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);

    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 4px;
      background: ${props => props.accent || '#3b82f6'};
    }

    &:hover {
      border-color: ${props => props.accent || '#3b82f6'};
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
      transform: translateY(-4px);
    }

    .stat-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 20px;

      .stat-info {
        .title {
          color: #64748b;
          font-size: 14px;
          font-weight: 600;
          margin: 0 0 8px 0;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .value {
          color: #1e293b;
          font-size: 36px;
          font-weight: 800;
          margin: 0;
          line-height: 1;
        }
      }

      .icon {
        width: 52px;
        height: 52px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: ${props => props.accent || '#3b82f6'};
        color: white;
        box-shadow: 0 4px 12px ${props => props.accent ? `${props.accent}30` : 'rgba(59, 130, 246, 0.3)'};
      }
    }

    .stat-trend {
      display: flex;
      align-items: center;
      gap: 6px;
      color: #059669;
      font-size: 13px;
      font-weight: 600;

      &.negative {
        color: #dc2626;
      }
    }
  `;

const ContentSection = styled.div`
    /* Removed white background card styling for LOG&File cards */
  `;

const SectionHeader = styled.div`
    padding: 32px;
    border-bottom: 1px solid #f1f5f9;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #fafbfc;

    .section-title {
      display: flex;
      align-items: center;
      gap: 16px;

      h2 {
        color: #0f172a;
        font-size: 24px;
        font-weight: 800;
        margin: 0;
      }

      .badge {
        background: #eff6ff;
        color: #3b82f6;
        padding: 8px 16px;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 600;
        border: 1px solid #bfdbfe;
      }
    }
  `;

const DatabaseTable = styled.div`
    .table-header {
      display: grid;
      grid-template-columns: 2.5fr 1fr 1fr 1.2fr 120px;
      gap: 24px;
      padding: 20px 32px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;

      .header-cell {
        color: #475569;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.8px;
      }
    }

    .table-body {
      max-height: 500px;
      overflow-y: auto;
    }

    .table-row {
      display: grid;
      grid-template-columns: 2.5fr 1fr 1fr 1.2fr 120px;
      gap: 24px;
      padding: 24px 32px;
      border-bottom: 1px solid #f1f5f9;
      transition: all 0.2s;

      &:hover {
        background: linear-gradient(135deg, #f8fafc, #ffffff);
      }

      &:last-child {
        border-bottom: none;
      }

      &.connected-row {
        background: linear-gradient(135deg, #ecfdf5, #f0fdf4);
        border-left: 4px solid #10b981;
        
        &:hover {
          background: linear-gradient(135deg, #d1fae5, #ecfdf5);
        }
      }
    }

    .connected-indicator {
      color: #10b981;
      font-weight: 600;
      font-size: 12px;
      background: #dcfce7;
      padding: 2px 8px;
      border-radius: 12px;
      margin-left: 8px;
    }

      .cell {
        display: flex;
        align-items: center;

        &.database-info {
          .db-name {
            color: #1e293b;
            font-size: 15px;
            font-weight: 600;
            margin: 0 0 4px 0;
          }

          .db-details {
            color: #64748b;
            font-size: 13px;
            font-family: 'SF Mono', 'Consolas', monospace;
            background: #f1f5f9;
            padding: 2px 6px;
            border-radius: 4px;
          }
        }

        &.status {
          .status-badge {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;

            &.connected {
              background: linear-gradient(135deg, #dcfce7, #bbf7d0);
              color: #166534;
              border: 1px solid #86efac;
            }

            &.disconnected {
              background: linear-gradient(135deg, #f3f4f6, #e5e7eb);
              color: #4b5563;
              border: 1px solid #d1d5db;
            }

            .dot {
              width: 8px;
              height: 8px;
              border-radius: 50%;
              background: currentColor;
            }
          }
        }

        &.actions {
          gap: 8px;
        }
      }
    }
  `;

const ActionButtonSmall = styled.button`
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
    border: none;

    &.connect {
      background: linear-gradient(135deg, #3b82f6, #2563eb);
      color: white;
      box-shadow: 0 2px 4px rgba(59, 130, 246, 0.3);

      &:hover:not(:disabled) {
        background: linear-gradient(135deg, #2563eb, #1d4ed8);
        transform: translateY(-1px);
        box-shadow: 0 4px 8px rgba(59, 130, 246, 0.4);
      }

      &:disabled {
        background: linear-gradient(135deg, #64748b, #475569);
        cursor: not-allowed;
        transform: none;
        box-shadow: 0 2px 4px rgba(100, 116, 139, 0.3);
        opacity: 0.8;
        
        &.loading {
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          opacity: 0.9;
          animation: pulse 1.5s ease-in-out infinite;
        }
      }
      
      @keyframes pulse {
        0%, 100% {
          opacity: 0.9;
        }
        50% {
          opacity: 0.7;
        }
      }
    }

    &.disconnect {
      background: linear-gradient(135deg, #ef4444, #dc2626);
      color: white;
      box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3);

      &:hover:not(:disabled) {
        background: linear-gradient(135deg, #dc2626, #b91c1c);
        transform: translateY(-1px);
        box-shadow: 0 4px 8px rgba(239, 68, 68, 0.4);
      }
    }
  `;

const EmptyState = styled.div`
    text-align: center;
    padding: 80px 32px;

    .icon {
      width: 80px;
      height: 80px;
      margin: 0 auto 24px;
      color: #cbd5e1;
    }

    .title {
      color: #475569;
      font-size: 20px;
      font-weight: 600;
      margin: 0 0 12px 0;
    }

    .subtitle {
      color: #64748b;
      font-size: 15px;
      margin: 0;
      line-height: 1.5;
    }
  `;

const LoadingState = styled.div`
    text-align: center;
    padding: 80px 32px;
    color: #64748b;
    font-size: 15px;
  `;

const AlertBanner = styled.div`
    padding: 16px 32px;
    background: ${props => props.type === 'success' ?
      'linear-gradient(135deg, #dcfce7, #bbf7d0)' :
      'linear-gradient(135deg, #fef2f2, #fecaca)'};
    border-left: 4px solid ${props => props.type === 'success' ? '#16a34a' : '#dc2626'};
    color: ${props => props.type === 'success' ? '#166534' : '#991b1b'};
    font-size: 14px;
    font-weight: 500;
    margin-bottom: 24px;
    border-radius: 8px;
    border: 1px solid ${props => props.type === 'success' ? '#bbf7d0' : '#fecaca'};
  `;

  // Loading Card Component
  const CardLoadingState = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    min-height: ${props => props.minHeight || '340px'};
    background: #fff;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);

    .loading-dots {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;

      .dot {
        width: 12px;
        height: 12px;
        background: #3b82f6;
        border-radius: 50%;
        animation: pulse-dot 1.4s infinite ease-in-out;

        &:nth-child(1) {
          animation-delay: 0s;
        }
        &:nth-child(2) {
          animation-delay: 0.2s;
        }
        &:nth-child(3) {
          animation-delay: 0.4s;
        }
      }
    }

    .loading-text {
      color: #64748b;
      font-size: 14px;
      font-weight: 500;
    }
  `;

  // General Modal Components
  const ModalOverlay = styled.div`
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.2s ease-out;
    backdrop-filter: blur(4px);
  `;

  const ModalContent = styled.div`
    background: white;
    border-radius: 16px;
    width: 100%;
    max-width: 600px;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    position: relative;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
    animation: modalSlideIn 0.3s ease-out;

    @keyframes modalSlideIn {
      from {
        opacity: 0;
        transform: scale(0.95) translateY(-20px);
      }
      to {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }
  `;

  const ModalHeader = styled.div`
    padding: 24px 32px;
    border-bottom: 1px solid #e5e7eb;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;

    h2 {
      margin: 0;
      color: #111827;
      font-size: 20px;
      font-weight: 700;
    }

    button {
      background: none;
      border: none;
      padding: 8px;
      cursor: pointer;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #6b7280;
      transition: all 0.2s ease;

      &:hover {
        background: #f3f4f6;
        color: #111827;
      }
    }
  `;

  const ModalBody = styled.div`
    padding: 32px;
    max-height: 60vh;
    overflow-y: auto;
    flex: 1;

    &::-webkit-scrollbar {
      width: 8px;
    }

    &::-webkit-scrollbar-track {
      background: #f1f5f9;
      border-radius: 4px;
    }

    &::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 4px;

      &:hover {
        background: #94a3b8;
      }
    }
  `;

  // Client Updates Modal Components
  const UpdatesModalOverlay = styled.div`
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    padding: 20px;
    backdrop-filter: blur(6px);
  `;

  const UpdatesModalContent = styled.div`
    background: white;
    border-radius: 20px;
    width: 100%;
    max-width: 900px;
    max-height: 85vh;
    overflow: hidden;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35);
    position: relative;
    animation: modalSlideIn 0.3s ease-out;
    
    @keyframes modalSlideIn {
      from {
        opacity: 0;
        transform: scale(0.9) translateY(-30px);
      }
      to {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }
  `;

  const UpdatesModalHeader = styled.div`
    padding: 28px 36px;
    border-bottom: 1px solid rgba(245, 158, 11, 0.1);
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: linear-gradient(135deg, #f59e0b, #d97706, #ea580c);
    color: white;
    position: relative;
    overflow: hidden;

    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: radial-gradient(circle at top right, rgba(255, 255, 255, 0.1), transparent 70%);
      pointer-events: none;
      z-index: 0;
    }

    @keyframes spin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }

    h2 {
      font-size: 26px;
      font-weight: 700;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 16px;
      position: relative;
      z-index: 1;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);

      .icon {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.25);
        backdrop-filter: blur(10px);
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
      }
    }

    /* Ensure all children have proper z-index */
    > * {
      position: relative;
      z-index: 1;
    }
  `;

  const UpdatesModalBody = styled.div`
    padding: 32px 36px;
    max-height: 60vh;
    overflow-y: auto;
    
    &::-webkit-scrollbar {
      width: 8px;
    }
    
    &::-webkit-scrollbar-track {
      background: #f1f5f9;
      border-radius: 4px;
    }
    
    &::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 4px;
    }
  `;

  const UpdateFormSection = styled.div`
    background: linear-gradient(135deg, #f8fafc, #ffffff);
    border-radius: 16px;
    padding: 28px;
    margin-bottom: 32px;
    border: 1px solid #e2e8f0;
    
    h3 {
      color: #1e293b;
      font-size: 20px;
      font-weight: 700;
      margin: 0 0 20px 0;
      display: flex;
      align-items: center;
      gap: 12px;
      
      .icon {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: linear-gradient(135deg, #3b82f6, #2563eb);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }
  `;

  const FormGrid = styled.div`
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin-bottom: 20px;
    
    @media (max-width: 768px) {
      grid-template-columns: 1fr;
    }
  `;

  const FormGroup = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    
    label {
      color: #374151;
      font-size: 14px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    select, input, textarea {
      padding: 12px 16px;
      border: 2px solid #e5e7eb;
      border-radius: 10px;
      font-size: 14px;
      background: white;
      transition: all 0.2s ease;
      
      &:focus {
        outline: none;
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
      }
    }
    
    textarea {
      resize: vertical;
      min-height: 100px;
    }
  `;

  const UpdateTypeSelector = styled.div`
    display: flex;
    gap: 12px;
    margin-bottom: 20px;
    
    .type-option {
      flex: 1;
      padding: 16px;
      border: 2px solid #e5e7eb;
      border-radius: 12px;
      cursor: pointer;
      text-align: center;
      transition: all 0.2s ease;
      background: white;
      
      &.selected {
        border-color: #3b82f6;
        background: linear-gradient(135deg, #eff6ff, #dbeafe);
        
        .icon {
          color: #3b82f6;
        }
      }
      
      &:hover {
        border-color: #cbd5e1;
      }
      
      .icon {
        width: 32px;
        height: 32px;
        margin: 0 auto 8px;
        color: #64748b;
        transition: color 0.2s ease;
      }
      
      .title {
        font-size: 14px;
        font-weight: 600;
        color: #1e293b;
        margin: 0;
      }
      
      .desc {
        font-size: 12px;
        color: #64748b;
        margin: 4px 0 0 0;
      }
    }
  `;

  const SendButton = styled.button`
    background: linear-gradient(135deg, #3b82f6, #2563eb);
    color: white;
    border: none;
    padding: 14px 28px;
    border-radius: 12px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 10px;
    transition: all 0.2s ease;
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
    
    &:hover:not(:disabled) {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      transform: translateY(-2px);
      box-shadow: 0 6px 16px rgba(59, 130, 246, 0.4);
    }
    
    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }
  `;

  const UpdatesList = styled.div`
    .section-title {
      color: #1e293b;
      font-size: 18px;
      font-weight: 700;
      margin: 0 0 16px 0;
      display: flex;
      align-items: center;
      gap: 10px;
    }
  `;

  const UpdateItem = styled.div`
    background: linear-gradient(135deg, #ffffff, #fefefe);
    border: 2px solid transparent;
    background-clip: padding-box;
    border-radius: 16px;
    padding: 24px;
    margin-bottom: 20px;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    position: relative;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 16px;
      padding: 2px;
      background: linear-gradient(135deg, #f59e0b15, #ea580c15);
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      opacity: 0;
      transition: opacity 0.3s ease;
      pointer-events: none;
    }

    &:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 24px rgba(245, 158, 11, 0.15);

      &::before {
        opacity: 1;
      }
    }

    .update-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 16px;
      gap: 12px;

      .update-meta {
        flex: 1;
        min-width: 0;

        .client-name {
          color: #1e293b;
          font-size: 17px;
          font-weight: 700;
          margin: 0 0 6px 0;
          display: block;
        }

        .instance-name {
          color: #64748b;
          font-size: 13px;
          display: block;
          margin-bottom: 4px;
          font-weight: 500;
        }

        .timestamp {
          color: #94a3b8;
          font-size: 12px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
      }

      .update-type {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: flex-start;

        .type-badge {
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
          white-space: nowrap;
        }

        &.maintenance {
          background: linear-gradient(135deg, #fef3c7, #fde68a);
          color: #92400e;
        }

        &.outage {
          background: linear-gradient(135deg, #fecaca, #fca5a5);
          color: #991b1b;
        }

        &.info {
          background: linear-gradient(135deg, #dbeafe, #bfdbfe);
          color: #1e40af;
        }

        &.resolved {
          background: linear-gradient(135deg, #d1fae5, #a7f3d0);
          color: #065f46;
        }
      }
    }

    .request-title {
      color: #1e293b;
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 12px 0;
      line-height: 1.5;
    }

    .update-message {
      color: #475569;
      font-size: 14px;
      line-height: 1.6;
      margin: 0;
    }
  `;

  // Enhanced Mount Space Card with Modern Visualizations
  const MountSpaceCard = ({ mountSpace }) => {
    // Debug logging
    console.log('🔍 MountSpaceCard received data:', mountSpace);
    console.log('🔍 Data type:', typeof mountSpace);
    console.log('🔍 Data keys:', mountSpace ? Object.keys(mountSpace) : 'null');

    // Handle different possible data structures
    let filesystemData = null;
    if (mountSpace?.all_filesystems) {
      console.log('✅ Found all_filesystems:', mountSpace.all_filesystems);
      filesystemData = mountSpace.all_filesystems;
    } else if (mountSpace?.data) {
      console.log('✅ Found data:', mountSpace.data);
      filesystemData = mountSpace.data;
    } else if (Array.isArray(mountSpace)) {
      console.log('✅ mountSpace is array:', mountSpace);
      filesystemData = mountSpace;
    } else {
      console.log('❌ No filesystem data found in structure');
      console.log('Available keys:', mountSpace ? Object.keys(mountSpace) : 'none');
    }

    console.log('📊 Final filesystemData:', filesystemData);
    console.log('📊 filesystemData length:', filesystemData?.length);

    if (!mountSpace || mountSpace.error || !filesystemData || filesystemData.length === 0) {
      return (
        <div style={{ 
          background: '#fff', 
          borderRadius: '12px', 
          border: '1px solid #e2e8f0', 
          padding: '14px',
          height: 'fit-content',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          overflow: 'hidden'
        }}>
          <h3 style={{ margin: '0 0 12px 0', color: '#1e293b', fontSize: '16px', fontWeight: '700' }}>
            Filesystem Usage
          </h3>
          <div style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>
            {mountSpace?.error ? (
              <div>
                <div style={{ color: '#dc2626', marginBottom: '12px', fontWeight: '600', fontSize: '14px' }}>
                  ⚠️ {mountSpace.error}
                </div>

                {/* Show additional details if available */}
                {mountSpace.details && (
                  <div style={{
                    fontSize: '11px',
                    color: '#64748b',
                    background: '#f8fafc',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    marginBottom: '12px',
                    textAlign: 'left',
                    border: '1px solid #e2e8f0'
                  }}>
                    <strong>Details:</strong> {mountSpace.details}
                  </div>
                )}

                {/* SSH Configuration Missing */}
                {mountSpace.error.includes('SSH connection details not configured') && (
                  <div style={{
                    fontSize: '12px',
                    color: '#1f2937',
                    background: '#fef3c7',
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid #f59e0b',
                    textAlign: 'left',
                    marginTop: '12px'
                  }}>
                    <div style={{ fontWeight: '700', marginBottom: '10px', color: '#92400e', fontSize: '13px' }}>
                      🔧 Configuration Required
                    </div>
                    <div style={{ fontSize: '11px', lineHeight: '1.6', marginBottom: '10px', color: '#451a03' }}>
                      To enable filesystem and inode monitoring, please configure the following SSH connection details for this database:
                    </div>
                    <div style={{
                      background: '#fffbeb',
                      padding: '10px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      lineHeight: '1.8',
                      fontFamily: 'monospace',
                      border: '1px solid #fde68a'
                    }}>
                      <div><strong>• Application Hostname:</strong> Server IP or hostname</div>
                      <div><strong>• OS Username:</strong> Linux/Unix user with access</div>
                      <div><strong>• OS Password:</strong> Password for OS user</div>
                      <div><strong>• SSH Port:</strong> Default is 22 (optional)</div>
                    </div>
                    <div style={{ fontSize: '10px', color: '#78716c', marginTop: '10px', fontStyle: 'italic' }}>
                      💡 Contact your administrator to update these fields in the database configuration.
                    </div>
                  </div>
                )}

                {/* SSH Authentication Error */}
                {mountSpace.error.includes('SSH authentication failed') && (
                  <div style={{
                    fontSize: '12px',
                    color: '#1f2937',
                    background: '#fee2e2',
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid #fca5a5',
                    textAlign: 'left',
                    marginTop: '12px'
                  }}>
                    <div style={{ fontWeight: '700', marginBottom: '8px', color: '#991b1b', fontSize: '13px' }}>
                      🔐 Authentication Failed
                    </div>
                    <div style={{ fontSize: '11px', lineHeight: '1.6', color: '#450a0a' }}>
                      The SSH credentials are incorrect. Please verify:
                    </div>
                    <ul style={{ fontSize: '11px', lineHeight: '1.6', color: '#450a0a', margin: '8px 0', paddingLeft: '20px' }}>
                      <li>OS Username is correct</li>
                      <li>OS Password is correct</li>
                      <li>User has SSH access to the server</li>
                    </ul>
                  </div>
                )}

                {/* SSH Connection Error */}
                {mountSpace.error.includes('SSH connection failed') && !mountSpace.error.includes('authentication') && (
                  <div style={{
                    fontSize: '12px',
                    color: '#1f2937',
                    background: '#fee2e2',
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid #fca5a5',
                    textAlign: 'left',
                    marginTop: '12px'
                  }}>
                    <div style={{ fontWeight: '700', marginBottom: '8px', color: '#991b1b', fontSize: '13px' }}>
                      🌐 Connection Failed
                    </div>
                    <div style={{ fontSize: '11px', lineHeight: '1.6', color: '#450a0a' }}>
                      Cannot establish SSH connection to the server. Please check:
                    </div>
                    <ul style={{ fontSize: '11px', lineHeight: '1.6', color: '#450a0a', margin: '8px 0', paddingLeft: '20px' }}>
                      <li>Application hostname is correct and reachable</li>
                      <li>SSH port is correct (default: 22)</li>
                      <li>Server firewall allows SSH connections</li>
                      <li>SSH service is running on the server</li>
                    </ul>
                  </div>
                )}

                {/* Timeout Error */}
                {(mountSpace.error.includes('timeout') || mountSpace.details?.includes('timeout')) && (
                  <div style={{
                    fontSize: '12px',
                    color: '#1f2937',
                    background: '#fef3c7',
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid #f59e0b',
                    textAlign: 'left',
                    marginTop: '12px'
                  }}>
                    <div style={{ fontWeight: '700', marginBottom: '8px', color: '#92400e', fontSize: '13px' }}>
                      ⏱️ Connection Timeout
                    </div>
                    <div style={{ fontSize: '11px', lineHeight: '1.6', color: '#451a03', marginBottom: '10px' }}>
                      The SSH connection is taking too long to respond. This could be due to:
                    </div>
                    <ul style={{ fontSize: '11px', lineHeight: '1.6', color: '#451a03', margin: '8px 0', paddingLeft: '20px' }}>
                      <li>Slow network connection to the server</li>
                      <li>Server is under heavy load</li>
                      <li>Firewall rules causing delays</li>
                      <li>Large filesystem output taking time to process</li>
                    </ul>
                    <div style={{
                      background: '#fffbeb',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      marginTop: '10px',
                      fontSize: '10px',
                      color: '#78716c',
                      border: '1px solid #fde68a'
                    }}>
                      💡 <strong>Tip:</strong> The timeout has been increased to 25 seconds. Try refreshing after a moment. If the issue persists, check your network connection to the server.
                    </div>
                  </div>
                )}

                {/* Paramiko Error */}
                {(mountSpace.error.includes('paramiko') || mountSpace.error.includes('SSH library')) && (
                  <div style={{
                    fontSize: '12px',
                    color: '#1f2937',
                    background: '#fef3c7',
                    padding: '12px',
                    borderRadius: '6px',
                    border: '1px solid #f59e0b',
                    textAlign: 'left'
                  }}>
                    <div style={{ fontWeight: '600', marginBottom: '6px' }}>🔧 Backend Fix Required:</div>
                    <div style={{ fontSize: '11px', lineHeight: '1.4' }}>
                      Install paramiko on your backend server:
                      <br />
                      <code style={{ background: '#fff', padding: '2px 4px', borderRadius: '3px' }}>
                        pip install paramiko
                      </code>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              'No filesystem data available'
            )}
          </div>
          {/* Debug info */}
          <div style={{
            fontSize: '10px',
            color: '#9ca3af',
            textAlign: 'left',
            marginTop: '12px',
            padding: '10px',
            background: '#f9fafb',
            borderRadius: '6px',
            border: '1px solid #e5e7eb',
            fontFamily: 'monospace'
          }}>
            <div style={{ fontWeight: '600', marginBottom: '6px', color: '#6b7280' }}>🔍 Debug Information:</div>
            <div>Status: {mountSpace ? 'Data received but no filesystems found' : 'No mount space data'}</div>
            {mountSpace && (
              <>
                <div>Has Error: {mountSpace.error ? 'Yes' : 'No'}</div>
                <div>Data Keys: {Object.keys(mountSpace).join(', ')}</div>
                <div>all_filesystems: {mountSpace.all_filesystems ? `Array(${mountSpace.all_filesystems?.length})` : 'undefined'}</div>
                <div>oracle_filesystems: {mountSpace.oracle_filesystems ? `Array(${mountSpace.oracle_filesystems?.length})` : 'undefined'}</div>
                <div style={{ marginTop: '6px', fontSize: '9px', color: '#9ca3af' }}>
                  Check browser console (F12) for full data structure
                </div>
              </>
            )}
          </div>
        </div>
      );
    }

    // Process ALL filesystems (exclude tmpfs, devtmpfs) - no limit for scrolling
    const allFilesystems = filesystemData
      .filter(fs => {
        const fsName = fs.filesystem || fs.Filesystem || '';
        return !fsName.includes('tmpfs') && !fsName.includes('devtmpfs');
      })
      .map(fs => {
        // Handle percentage with or without % symbol
        let usageStr = fs.used_percent || fs['Use%'] || fs.usagePercent || '0';
        if (typeof usageStr === 'string') {
          usageStr = usageStr.replace('%', '');
        }
        const usagePercent = parseInt(usageStr) || 0;

        // Handle inode percentage
        let inodeUsageStr = fs.inodes_used_percent || '0';
        if (typeof inodeUsageStr === 'string') {
          inodeUsageStr = inodeUsageStr.replace('%', '');
        }
        const inodeUsagePercent = parseInt(inodeUsageStr) || 0;

        return {
          mountPoint: fs.mount_point || fs['Mounted on'] || fs.mountPoint || 'Unknown',
          usagePercent: usagePercent,
          available: fs.available || fs.Avail || fs.free || 'N/A',
          filesystem: fs.filesystem || fs.Filesystem || 'Unknown',
          // Inode information
          inodesTotal: fs.inodes_total || 'N/A',
          inodesUsed: fs.inodes_used || 'N/A',
          inodesAvailable: fs.inodes_available || 'N/A',
          inodeUsagePercent: inodeUsagePercent
        };
      })
      .sort((a, b) => b.usagePercent - a.usagePercent);

    // Optimized Mini Progress Ring Component
    const MiniProgressRing = ({ percentage, size = 36 }) => {
      const strokeWidth = 3;
      const radius = (size - strokeWidth) / 2;
      const circumference = radius * 2 * Math.PI;
      const offset = circumference - (percentage / 100) * circumference;
      
      const getColor = (percent) => {
        if (percent >= 90) return '#dc2626';
        if (percent >= 80) return '#ea580c';
        if (percent >= 70) return '#d97706';
        if (percent >= 60) return '#ca8a04';
        return '#16a34a';
      };

      const getBgColor = (percent) => {
        if (percent >= 90) return '#fef2f2';
        if (percent >= 80) return '#fff7ed';
        if (percent >= 70) return '#fffbeb';
        if (percent >= 60) return '#fefce8';
        return '#f0fdf4';
      };

      return (
        <div style={{ 
          position: 'relative', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          width: size + 4,
          height: size + 4,
          borderRadius: '50%',
          background: getBgColor(percentage)
        }}>
          <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#e5e7eb"
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={getColor(percentage)}
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.4s ease-out' }}
            />
          </svg>
          <div style={{
            position: 'absolute',
            fontSize: '9px',
            fontWeight: '700',
            color: getColor(percentage),
            lineHeight: '1'
          }}>
            {percentage}%
          </div>
        </div>
      );
    };

    // Get mount point display name
    const getMountDisplayName = (mountPoint) => {
      if (mountPoint === '/') return 'Root';
      if (mountPoint.includes('/oradata')) return 'Oracle Data';
      if (mountPoint.includes('/home')) return 'Home';
      if (mountPoint.includes('/var')) return 'Var';
      if (mountPoint.includes('/boot')) return 'Boot';
      if (mountPoint.includes('/mnt')) return 'Mount Data';
      return mountPoint.split('/').pop() || mountPoint;
    };

    // Get filesystem type display
    const getFilesystemType = (filesystem) => {
      if (filesystem.includes('mapper')) return 'LVM';
      if (filesystem.includes('nfs')) return 'NFS';
      if (filesystem.includes('/dev/sd')) return 'Disk';
      return 'Other';
    };

    return (
      <div style={{
        background: '#fff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '16px',
        height: '550px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        width: '91%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Header with summary */}
        <div style={{ marginBottom: '12px', flexShrink: 0 }}>
          <h3 style={{ margin: '0 0 4px 0', color: '#1e293b', fontSize: '16px', fontWeight: '700' }}>
            Filesystem Usage (Disk & Inode)
          </h3>
          <div style={{ fontSize: '11px', color: '#64748b' }}>
            {allFilesystems.filter(fs => fs.usagePercent >= 80 || fs.inodeUsagePercent >= 80).length} critical, {allFilesystems.length} total mounts
          </div>
        </div>
        
        {/* Filesystem List with Scrolling */}
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '6px',
          flex: 1,
          overflowY: 'auto',
          maxHeight: '100%',
          paddingRight: '4px'
        }}>
          {allFilesystems.map((fs, index) => (
            <div key={index} style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '8px 10px',
              borderRadius: '8px',
              background: (fs.usagePercent >= 80 || fs.inodeUsagePercent >= 80) ? '#fef2f2' : '#f8fafc',
              border: `1px solid ${(fs.usagePercent >= 80 || fs.inodeUsagePercent >= 80) ? '#fecaca' : '#f1f5f9'}`,
              transition: 'all 0.2s ease'
            }}>
              {/* Header Row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {/* Mount Point Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '2px'
                  }}>
                    <span style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: '#1f2937',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '70%'
                    }}>
                      {getMountDisplayName(fs.mountPoint)}
                    </span>
                    <span style={{
                      fontSize: '10px',
                      fontWeight: '500',
                      color: '#6b7280',
                      background: '#f3f4f6',
                      padding: '2px 6px',
                      borderRadius: '4px'
                    }}>
                      {getFilesystemType(fs.filesystem)}
                    </span>
                  </div>

                  <div style={{
                    fontSize: '10px',
                    color: '#6b7280',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    {fs.mountPoint}
                  </div>
                </div>

                {/* Warning Indicator */}
                {(fs.usagePercent >= 85 || fs.inodeUsagePercent >= 85) && (
                  <div style={{
                    fontSize: '16px',
                    color: '#dc2626',
                    fontWeight: '600',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px'
                  }}>
                    <span>⚠️</span>
                    <span style={{ fontSize: '8px', color: '#991b1b' }}>
                      CRITICAL
                    </span>
                  </div>
                )}
              </div>

              {/* Disk Space Row - Horizontally Aligned */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {/* Disk Space Progress Ring */}
                <div style={{ flexShrink: 0 }}>
                  <MiniProgressRing percentage={fs.usagePercent} size={32} />
                </div>

                {/* Disk Space Details */}
                <div style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  padding: '6px 8px',
                  background: '#ffffff',
                  borderRadius: '6px',
                  border: '1px solid #e2e8f0'
                }}>
                  <div style={{
                    fontSize: '9px',
                    fontWeight: '600',
                    color: '#475569',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    💾 Disk Space
                  </div>
                  <div style={{
                    fontSize: '10px',
                    color: '#059669',
                    fontWeight: '500',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <span style={{ fontSize: '11px' }}>✓</span>
                    <span>{fs.available} available</span>
                  </div>
                </div>
              </div>

              {/* Inode Row - Horizontally Aligned */}
              {fs.inodesTotal !== 'N/A' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {/* Inode Progress Ring */}
                  <div style={{ flexShrink: 0 }}>
                    <MiniProgressRing percentage={fs.inodeUsagePercent} size={32} />
                  </div>

                  {/* Inode Details */}
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '6px 8px',
                    background: '#ffffff',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0'
                  }}>
                    <div style={{
                      fontSize: '9px',
                      fontWeight: '600',
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      📊 Inode Usage
                    </div>
                    <div style={{
                      fontSize: '10px',
                      color: fs.inodeUsagePercent >= 80 ? '#dc2626' : '#059669',
                      fontWeight: '500',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <span style={{ fontSize: '11px' }}>
                        {fs.inodeUsagePercent >= 80 ? '⚠' : '✓'}
                      </span>
                      <span>{fs.inodesAvailable} free of {fs.inodesTotal}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

      </div>
    );
  };

  // Tablespace Details Modal Component
  const TablespaceDetailsModal = ({ tablespace, onClose, connectedDatabase }) => {
    const [activeTab, setActiveTab] = useState('overview');
    const [showAddDatafile, setShowAddDatafile] = useState(false);
    const [suggestedDatafileName, setSuggestedDatafileName] = useState('');
    const [datafileSize, setDatafileSize] = useState('100');
    const [datafileSizeUnit, setDatafileSizeUnit] = useState('M');
    const [isAdding, setIsAdding] = useState(false);
    const [realDatafiles, setRealDatafiles] = useState([]);
    const [loadingDatafiles, setLoadingDatafiles] = useState(false);
    const [datafilesError, setDatafilesError] = useState(null);
    const [fragmentationData, setFragmentationData] = useState(null);
    const [loadingFragmentation, setLoadingFragmentation] = useState(false);
    const [fragmentationError, setFragmentationError] = useState(null);

    // Fetch real datafiles from Oracle database
    const fetchRealDatafiles = useCallback(async () => {
      setLoadingDatafiles(true);
      setDatafilesError(null);

      console.log('🔍 Fetching datafiles for tablespace:', tablespace.tablespace_name);
      console.log('🔍 Using database ID:', connectedDatabase);

      try {
        // Use the correct monitoring endpoint with database_id as query parameter
        const response = await api.get(`/api/monitoring/tablespace-datafiles/${tablespace.tablespace_name.toUpperCase()}/`, {
          params: {
            database_id: connectedDatabase
          },
          timeout: 30000  // Increase timeout to 30 seconds for slower queries
        });
        console.log('✅ Datafiles API response:', response.data);
        
        if (response.data && response.data.success) {
          const datafiles = response.data.datafiles || [];
          console.log('📁 Parsed datafiles:', datafiles);

          // Transform the datafiles to ensure consistent format
          const formattedDatafiles = datafiles.map(df => ({
            FILE_NAME: df.FILE_NAME || df.file_name,
            MB: df.SIZE_MB || df.size_mb || 0,
            SIZE_GB: df.SIZE_GB || df.size_gb || 0,
            STATUS: df.STATUS || df.status,
            AUTOEXTENSIBLE: df.AUTOEXTENSIBLE || df.autoextensible,
            MAX_SIZE_MB: df.MAX_SIZE_MB || df.max_size_mb || 0,
            FILE_ID: df.FILE_ID || df.file_id
          }));

          console.log('✅ Total datafiles loaded:', formattedDatafiles.length);
          setRealDatafiles(formattedDatafiles);
        } else {
          throw new Error(response.data?.error || 'No datafile data received');
        }
      } catch (error) {
        console.error('❌ Failed to fetch datafiles:', error);
        console.error('Error details:', error.response?.data || error.message);

        let errorMessage = 'Failed to fetch datafile information';
        if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
          errorMessage = 'Request timed out. The database query is taking too long (>30s). Try again or check database performance.';
        } else if (error.response?.status === 400) {
          errorMessage = `Bad request: ${error.response?.data?.error || 'Invalid parameters'}`;
        } else if (error.response?.status === 500) {
          errorMessage = `Server error: ${error.response?.data?.error || 'Database connection failed'}`;
        } else {
          errorMessage = `${errorMessage}: ${error.message}`;
        }

        setDatafilesError(errorMessage);
        // Don't set mock data on error, keep empty to show proper error message
        setRealDatafiles([]);
      } finally {
        setLoadingDatafiles(false);
      }
    }, [tablespace.tablespace_name, connectedDatabase]);

    // Fetch real fragmentation data from Oracle database
    const fetchFragmentationData = useCallback(async () => {
      setLoadingFragmentation(true);
      setFragmentationError(null);

      console.log('📊 Fetching fragmentation data for tablespace:', tablespace.tablespace_name);

      try {
        const response = await api.get(`/api/monitoring/tablespace-fragmentation/${tablespace.tablespace_name.toUpperCase()}/`, {
          params: {
            database_id: connectedDatabase
          },
          timeout: 0  // No timeout - wait as long as needed for large tablespaces
        });
        console.log('✅ Fragmentation API response:', response.data);

        if (response.data && response.data.success) {
          const fragData = response.data.fragmentation;
          console.log('📊 Fragmentation data:', fragData);
          setFragmentationData(fragData);
        } else {
          throw new Error(response.data?.error || 'No fragmentation data received');
        }
      } catch (error) {
        console.error('❌ Failed to fetch fragmentation data:', error);
        console.error('Error details:', {
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          message: error.message
        });

        let errorMessage = 'Failed to fetch fragmentation data';
        if (error.response?.status === 404) {
          errorMessage = 'Fragmentation endpoint not found (404). Server may need restart.';
        } else if (error.response?.status === 500) {
          errorMessage = `Server error: ${error.response?.data?.error || 'Database query failed'}`;
        } else {
          errorMessage = error.response?.data?.error || error.message || 'Failed to fetch fragmentation data';
        }

        setFragmentationError(errorMessage);
        // Don't set data on error, keep it null to show error message
        setFragmentationData(null);
      } finally {
        setLoadingFragmentation(false);
      }
    }, [tablespace.tablespace_name, connectedDatabase]);

    // Generate intelligent datafile name suggestion based on real data
    const generateDatafileName = useCallback(() => {
      const tablespaceName = tablespace.tablespace_name.toLowerCase();

      if (realDatafiles && realDatafiles.length > 0) {
        console.log('🔍 Analyzing datafiles for naming pattern:', realDatafiles);

        // Extract all existing numbers from filenames for this tablespace
        const existingNumbers = [];
        let commonPattern = null;
        let commonDirectory = '';

        realDatafiles.forEach(file => {
          const fullPath = file.FILE_NAME || file.file_name || '';
          if (!fullPath) return;

          // Extract directory (most common one will be used)
          const lastSlashIndex = fullPath.lastIndexOf('/');
          const directory = lastSlashIndex >= 0 ? fullPath.substring(0, lastSlashIndex + 1) : '';
          const fileName = lastSlashIndex >= 0 ? fullPath.substring(lastSlashIndex + 1) : fullPath;

          if (!commonDirectory && directory) {
            commonDirectory = directory;
          }

          console.log('📂 Processing file:', fileName);

          // Try multiple common Oracle datafile patterns
          const patterns = [
            // Pattern: tablespacename01.dbf, tablespacename02.dbf
            new RegExp(`^${tablespaceName}(\\d+)\\.dbf$`, 'i'),
            // Pattern: tablespace_name01.dbf, tablespace_name02.dbf  
            new RegExp(`^${tablespaceName.replace(/_/g, '_')}(\\d+)\\.dbf$`, 'i'),
            // Pattern: ts_name_01.dbf, ts_name_02.dbf
            new RegExp(`^.*?_(\\d+)\\.dbf$`, 'i'),
            // Pattern: name01.dbf (generic)
            new RegExp(`^[a-zA-Z_]+(\\d+)\\.dbf$`, 'i'),
            // Pattern: any filename with numbers
            new RegExp(`(\\d+)`, 'g')
          ];

          // Try each pattern to extract numbers
          for (const pattern of patterns) {
            const matches = fileName.match(pattern);
            if (matches) {
              if (pattern.global) {
                // For global patterns, get all numbers
                const nums = fileName.match(/\d+/g);
                if (nums) {
                  nums.forEach(numStr => {
                    const num = parseInt(numStr, 10);
                    if (!existingNumbers.includes(num)) {
                      existingNumbers.push(num);
                    }
                  });
                }
              } else {
                // For specific patterns, get the captured group
                const num = parseInt(matches[1], 10);
                if (!existingNumbers.includes(num)) {
                  existingNumbers.push(num);
                }
                
                // Set pattern if this is the first match
                if (!commonPattern) {
                  commonPattern = {
                    prefix: fileName.substring(0, matches.index + matches[0].indexOf(matches[1])),
                    suffix: fileName.substring(matches.index + matches[0].indexOf(matches[1]) + matches[1].length),
                    hasLeadingZeros: matches[1].length > 1 && matches[1][0] === '0',
                    digitCount: matches[1].length
                  };
                }
              }
              break; // Use first matching pattern
            }
          }
        });

        console.log('🔢 Existing numbers found:', existingNumbers.sort((a, b) => a - b));
        console.log('🎯 Common pattern detected:', commonPattern);

        if (existingNumbers.length > 0) {
          // Sort numbers to find the next sequential one
          existingNumbers.sort((a, b) => a - b);
          
          // Find next available number (prefer sequential, not gap-filling for Oracle datafiles)
          const nextNumber = Math.max(...existingNumbers) + 1;
          
          console.log('📈 Next suggested number:', nextNumber);

          // Use detected pattern or create a sensible default
          if (commonPattern) {
            // Format number with same digit count and leading zeros as existing files
            let numberStr = String(nextNumber);
            if (commonPattern.hasLeadingZeros) {
              numberStr = numberStr.padStart(Math.max(commonPattern.digitCount, numberStr.length), '0');
            }
            
            const suggestedFilename = `${commonPattern.prefix}${numberStr}${commonPattern.suffix}`;
            console.log('✅ Generated suggestion using detected pattern:', suggestedFilename);
            return suggestedFilename;
            
          } else {
            // Fallback: create standard Oracle naming convention
            const numberStr = nextNumber.toString().padStart(2, '0');
            const suggestedFilename = `${tablespaceName}${numberStr}.dbf`;
            console.log('✅ Generated suggestion using fallback pattern:', suggestedFilename);
            return suggestedFilename;
          }
        }
      }

      // Default pattern if no real data available
      console.log('🔄 Using default pattern for tablespace:', tablespaceName);
      return `${tablespaceName}01.dbf`;
    }, [realDatafiles, tablespace.tablespace_name]);

    // Fetch datafiles when modal opens
    useEffect(() => {
      fetchRealDatafiles();
      fetchFragmentationData();
    }, [fetchRealDatafiles, fetchFragmentationData]);

    useEffect(() => {
      if (showAddDatafile && realDatafiles.length > 0) {
        setSuggestedDatafileName(generateDatafileName());
      }
    }, [showAddDatafile, generateDatafileName, realDatafiles]);

    const handleAddDatafile = async () => {
      setIsAdding(true);
      try {
        // API call to add datafile would go here
        await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate API call
        console.log(`Adding datafile: ${suggestedDatafileName} (${datafileSize}${datafileSizeUnit})`);
        
        // Close modal after successful addition
        onClose();
      } catch (error) {
        console.error('Failed to add datafile:', error);
      } finally {
        setIsAdding(false);
      }
    };

    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}>
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '24px',
          width: '90%',
          maxWidth: '800px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
        }}>
          {/* Modal Header */}
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            marginBottom: '20px',
            borderBottom: '1px solid #e5e7eb',
            paddingBottom: '16px'
          }}>
            <h2 style={{ 
              margin: 0, 
              color: '#1f2937', 
              fontSize: '20px', 
              fontWeight: '700' 
            }}>
              Tablespace Details: {tablespace.tablespace_name}
            </h2>
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '24px',
                cursor: 'pointer',
                color: '#6b7280',
                padding: '4px'
              }}
            >
              ×
            </button>
          </div>

          {/* Tab Navigation */}
          <div style={{ 
            display: 'flex', 
            borderBottom: '1px solid #e5e7eb',
            marginBottom: '20px'
          }}>
            <button
              onClick={() => setActiveTab('overview')}
              style={{
                background: activeTab === 'overview' ? '#3b82f6' : 'transparent',
                color: activeTab === 'overview' ? 'white' : '#6b7280',
                border: 'none',
                padding: '12px 20px',
                borderRadius: '8px 8px 0 0',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer',
                borderBottom: activeTab === 'overview' ? '2px solid #3b82f6' : '2px solid transparent'
              }}
            >
              📊 Overview & Management
            </button>
            <button
              onClick={() => setActiveTab('datafiles')}
              style={{
                background: activeTab === 'datafiles' ? '#3b82f6' : 'transparent',
                color: activeTab === 'datafiles' ? 'white' : '#6b7280',
                border: 'none',
                padding: '12px 20px',
                borderRadius: '8px 8px 0 0',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer',
                marginLeft: '8px',
                borderBottom: activeTab === 'datafiles' ? '2px solid #3b82f6' : '2px solid transparent'
              }}
            >
              📁 Current Datafiles ({loadingDatafiles ? '...' : (tablespace.datafile_count || realDatafiles.length)})
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'overview' && (
            <>
              {/* Tablespace Overview */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <div style={{ 
              background: '#f8fafc', 
              padding: '16px', 
              borderRadius: '8px', 
              border: '1px solid #e2e8f0' 
            }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Usage</div>
              <div style={{ fontSize: '24px', fontWeight: '700', color: '#1f2937' }}>
                {tablespace.usage_percentage}%
              </div>
              <div style={{ fontSize: '11px', color: '#6b7280' }}>
                {tablespace.used_mb}MB / {tablespace.total_size_mb}MB
              </div>
            </div>
            
            <div style={{ 
              background: '#f8fafc', 
              padding: '16px', 
              borderRadius: '8px', 
              border: '1px solid #e2e8f0' 
            }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Available</div>
              <div style={{ fontSize: '24px', fontWeight: '700', color: '#10b981' }}>
                {((tablespace.free_space_mb || 0)).toFixed(0)}MB
              </div>
              <div style={{ fontSize: '11px', color: '#6b7280' }}>Free space</div>
            </div>

            <div style={{ 
              background: '#f8fafc', 
              padding: '16px', 
              borderRadius: '8px', 
              border: '1px solid #e2e8f0' 
            }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Status</div>
              <div style={{ 
                fontSize: '16px', 
                fontWeight: '600',
                color: tablespace.usage_percentage >= 90 ? '#ef4444' : 
                       tablespace.usage_percentage >= 70 ? '#f59e0b' : '#10b981'
              }}>
                {tablespace.usage_percentage >= 90 ? 'Critical' : 
                 tablespace.usage_percentage >= 70 ? 'Warning' : 'Healthy'}
              </div>
            </div>
          </div>

          {/* Fragmentation Details */}
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: '600',
              color: '#1f2937',
              marginBottom: '12px'
            }}>
              Fragmentation Analysis
            </h3>
            <div style={{
              background: '#f9fafb',
              padding: '16px',
              borderRadius: '8px',
              border: '1px solid #e5e7eb'
            }}>
              {loadingFragmentation ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '40px 20px',
                  gap: '16px'
                }}>
                  {/* Modern 3-dot pulse loader */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: '#3b82f6',
                      animation: 'pulse-dot 1.4s ease-in-out infinite',
                      animationDelay: '0s'
                    }}></div>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: '#3b82f6',
                      animation: 'pulse-dot 1.4s ease-in-out infinite',
                      animationDelay: '0.2s'
                    }}></div>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: '#3b82f6',
                      animation: 'pulse-dot 1.4s ease-in-out infinite',
                      animationDelay: '0.4s'
                    }}></div>
                  </div>
                  <div style={{
                    fontSize: '14px',
                    fontWeight: '600',
                    color: '#1f2937',
                    letterSpacing: '0.025em'
                  }}>
                    Analyzing Fragmentation
                  </div>
                  <style>{`
                    @keyframes pulse-dot {
                      0%, 100% {
                        transform: scale(0.8);
                        opacity: 0.5;
                      }
                      50% {
                        transform: scale(1.2);
                        opacity: 1;
                      }
                    }
                  `}</style>
                </div>
              ) : fragmentationError ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#ef4444' }}>
                  ⚠️ {fragmentationError}
                </div>
              ) : fragmentationData ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: '#6b7280' }}>Free Extents</div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                      {fragmentationData.freeExtents}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#6b7280' }}>Max Free Space</div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                      {fragmentationData.maxFreeMB?.toFixed(2)} MB
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#6b7280' }}>Min Free Space</div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                      {fragmentationData.minFreeMB?.toFixed(2)} MB
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#6b7280' }}>Status</div>
                    <div style={{
                      fontSize: '14px',
                      fontWeight: '600',
                      color: fragmentationData.status === 'Highly Fragmented' ? '#ef4444' :
                             fragmentationData.status === 'Moderately Fragmented' ? '#f59e0b' : '#10b981'
                    }}>
                      {fragmentationData.status}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                  No fragmentation data available
                </div>
              )}
            </div>
          </div>

          {/* Datafile Management */}
          <div style={{ marginBottom: '24px' }}>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              marginBottom: '12px' 
            }}>
              <h3 style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                color: '#1f2937', 
                margin: 0 
              }}>
                Datafile Management
              </h3>
              <button
                onClick={() => setShowAddDatafile(!showAddDatafile)}
                style={{
                  background: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                + Add Datafile
              </button>
            </div>

            {/* Add Datafile Form */}
            {showAddDatafile && (
              <div style={{ 
                background: '#fef3c7', 
                padding: '16px', 
                borderRadius: '8px', 
                border: '1px solid #f59e0b',
                marginBottom: '16px'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#92400e', margin: '0 0 12px 0' }}>
                  Add New Datafile
                </h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '12px', alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#92400e', display: 'block', marginBottom: '4px' }}>
                      Suggested Filename
                    </label>
                    <input
                      type="text"
                      value={suggestedDatafileName}
                      onChange={(e) => setSuggestedDatafileName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d97706',
                        borderRadius: '4px',
                        fontSize: '12px'
                      }}
                    />
                  </div>
                  
                  <div>
                    <label style={{ fontSize: '12px', color: '#92400e', display: 'block', marginBottom: '4px' }}>
                      Size
                    </label>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <input
                        type="number"
                        value={datafileSize}
                        onChange={(e) => setDatafileSize(e.target.value)}
                        style={{
                          width: '70px',
                          padding: '8px',
                          border: '1px solid #d97706',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}
                      />
                      <select
                        value={datafileSizeUnit}
                        onChange={(e) => setDatafileSizeUnit(e.target.value)}
                        style={{
                          padding: '8px',
                          border: '1px solid #d97706',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}
                      >
                        <option value="M">MB</option>
                        <option value="G">GB</option>
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={handleAddDatafile}
                    disabled={isAdding}
                    style={{
                      background: isAdding ? '#9ca3af' : '#059669',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: isAdding ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {isAdding ? 'Adding...' : 'Confirm Add'}
                  </button>
                </div>
                
                <div style={{ 
                  fontSize: '11px', 
                  color: '#92400e', 
                  marginTop: '8px',
                  fontStyle: 'italic'
                }}>
                  💡 Filename suggestion based on existing naming pattern
                </div>
              </div>
            )}
          </div>
            </>
          )}

          {/* Datafiles Tab Content */}
          {activeTab === 'datafiles' && (
            <div style={{ marginBottom: '24px' }}>
              <div style={{ 
                background: '#f8fafc', 
                padding: '16px', 
                borderRadius: '8px', 
                border: '1px solid #e2e8f0',
                marginBottom: '16px'
              }}>
                <h3 style={{ 
                  fontSize: '16px', 
                  fontWeight: '600', 
                  color: '#1f2937', 
                  marginBottom: '8px' 
                }}>
                  💡 Name Verification Helper
                </h3>
                <p style={{ 
                  fontSize: '13px', 
                  color: '#6b7280', 
                  margin: '0 0 12px 0', 
                  lineHeight: '1.4' 
                }}>
                  Review the current datafile names below to verify that the suggested name follows your naming convention.
                </p>
                <div style={{ 
                  background: '#e0f2fe', 
                  padding: '8px 12px', 
                  borderRadius: '4px', 
                  border: '1px solid #0891b2'
                }}>
                  <span style={{ fontSize: '12px', color: '#0c4a6e', fontWeight: '500' }}>
                    📝 Suggested Next Datafile: 
                  </span>
                  <span style={{ 
                    fontSize: '12px', 
                    color: '#0c4a6e', 
                    fontWeight: '700',
                    background: '#f0f9ff',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    marginLeft: '8px',
                    fontFamily: 'monospace'
                  }}>
                    {loadingDatafiles ? 'Loading...' : generateDatafileName()}
                  </span>
                  
                  {!loadingDatafiles && !datafilesError && realDatafiles.length > 0 && (
                    <div style={{ 
                      marginTop: '8px',
                      padding: '6px 10px',
                      background: '#dcfce7',
                      border: '1px solid #16a34a',
                      borderRadius: '4px',
                      fontSize: '11px',
                      color: '#15803d'
                    }}>
                      ✓ Based on analysis of {realDatafiles.length} existing datafiles - Name verified as unique
                    </div>
                  )}
                  
                  {datafilesError && (
                    <div style={{ 
                      marginTop: '8px',
                      padding: '6px 10px',
                      background: '#fef2f2',
                      border: '1px solid #ef4444',
                      borderRadius: '4px',
                      fontSize: '11px',
                      color: '#dc2626'
                    }}>
                      ⚠️ Using fallback naming - Verify manually before adding
                    </div>
                  )}
                </div>
              </div>

              {/* Enhanced Datafiles List */}
              <div style={{ 
                background: '#ffffff', 
                border: '1px solid #e5e7eb', 
                borderRadius: '12px',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
              }}>
                {/* Header */}
                <div style={{ 
                  padding: '16px 20px', 
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', 
                  color: 'white',
                  fontSize: '14px', 
                  fontWeight: '600'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>📁 Current Datafiles for {tablespace.tablespace_name}</span>
                    <span style={{ 
                      background: 'rgba(255,255,255,0.2)', 
                      padding: '4px 8px', 
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}>
                      {loadingDatafiles ? 'Loading...' : `${realDatafiles.length} files`}
                    </span>
                  </div>
                </div>

                {/* Datafiles List with Enhanced Details */}
                <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  {loadingDatafiles ? (
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      padding: '40px 20px',
                      color: '#6b7280'
                    }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '20px', marginBottom: '8px' }}>⏳</div>
                        <div style={{ fontSize: '14px' }}>Loading datafiles from Oracle...</div>
                      </div>
                    </div>
                  ) : datafilesError ? (
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      padding: '40px 20px',
                      color: '#dc2626'
                    }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '20px', marginBottom: '8px' }}>⚠️</div>
                        <div style={{ fontSize: '14px', marginBottom: '4px' }}>{datafilesError}</div>
                        <button 
                          onClick={fetchRealDatafiles}
                          style={{
                            background: '#3b82f6',
                            color: 'white',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          🔄 Retry
                        </button>
                      </div>
                    </div>
                  ) : realDatafiles.length === 0 ? (
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      padding: '40px 20px',
                      color: '#6b7280'
                    }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '20px', marginBottom: '8px' }}>📂</div>
                        <div style={{ fontSize: '14px' }}>No datafiles found for this tablespace</div>
                      </div>
                    </div>
                  ) : (
                    realDatafiles.map((datafile, index) => {
                      const fileName = (datafile.FILE_NAME || datafile.file_name || '').split('/').pop();
                      const fileDir = (datafile.FILE_NAME || datafile.file_name || '').substring(0, (datafile.FILE_NAME || datafile.file_name || '').lastIndexOf('/'));
                      const fileSizeMB = Math.round(datafile.MB || datafile.mb || 0);
                      
                      return (
                        <div key={index} style={{ 
                          padding: '16px 20px', 
                          borderBottom: index !== realDatafiles.length - 1 ? '1px solid #f3f4f6' : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          background: index % 2 === 0 ? '#fafafa' : '#ffffff',
                          transition: 'background 0.2s ease'
                        }}>
                          {/* File Icon */}
                          <div style={{
                            width: '32px',
                            height: '32px',
                            background: 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '14px'
                          }}>
                            📄
                          </div>

                          {/* File Details */}
                          <div style={{ flex: 1 }}>
                            <div style={{ 
                              fontSize: '14px', 
                              fontWeight: '600', 
                              color: '#1f2937',
                              marginBottom: '2px'
                            }}>
                              {fileName}
                            </div>
                            <div style={{ 
                              fontSize: '12px', 
                              color: '#6b7280',
                              fontFamily: 'monospace'
                            }}>
                              {fileDir}/
                            </div>
                          </div>

                          {/* File Size */}
                          <div style={{
                            background: '#fef3c7',
                            color: '#92400e',
                            padding: '4px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: '600'
                          }}>
                            {fileSizeMB}MB
                          </div>

                          {/* File Number Badge */}
                          <div style={{
                            background: '#e0e7ff',
                            color: '#3730a3',
                            padding: '4px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: '600'
                          }}>
                            #{index + 1}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pattern Analysis Footer */}
                <div style={{ 
                  padding: '12px 20px', 
                  background: '#f8fafc', 
                  borderTop: '1px solid #e5e7eb',
                  fontSize: '12px',
                  color: '#6b7280'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🔍</span>
                    <span>
                      <strong>Oracle Query Used:</strong> 
                      <code style={{ 
                        background: '#e5e7eb', 
                        padding: '2px 4px', 
                        borderRadius: '3px',
                        fontFamily: 'monospace',
                        fontSize: '11px'
                      }}>
                        SELECT file_name, bytes/1024/1024 "MB" FROM dba_data_files WHERE tablespace_name = '{tablespace.tablespace_name}'
                      </code>
                    </span>
                  </div>
                  {!loadingDatafiles && !datafilesError && realDatafiles.length > 0 && (
                    <div style={{ 
                      marginTop: '8px', 
                      fontSize: '11px', 
                      color: '#059669',
                      fontStyle: 'italic'
                    }}>
                      ✓ Pattern analysis complete - Next suggested datafile name is based on real Oracle data
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Modern Tablespace Grid Component
  const TablespacePieChart = ({ tablespaces, connectedDatabase }) => {
    const [selectedStatus, setSelectedStatus] = useState(null);
    const [hoveredTablespace, setHoveredTablespace] = useState(null);
    const [selectedTablespace, setSelectedTablespace] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [cachedTablespaces, setCachedTablespaces] = useState(null);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Modern color scheme
    const statusColors = {
      critical: '#ef4444',
      warning: '#f59e0b',
      ok: '#10b981'
    };

    // Cache tablespaces data and detect refresh state
    useEffect(() => {
      if (tablespaces && tablespaces.data && Array.isArray(tablespaces.data) && tablespaces.data.length > 0) {
        // We have valid new data
        setCachedTablespaces(tablespaces);
        setIsRefreshing(false);
      } else if (cachedTablespaces && (!tablespaces || !tablespaces.data || tablespaces.data.length === 0)) {
        // Data is being refreshed (became empty), but we have cached data
        setIsRefreshing(true);
      }
    }, [tablespaces, cachedTablespaces]);

    // Determine which data to display - prefer new data, fallback to cached
    const displayTablespaces = (tablespaces && tablespaces.data && Array.isArray(tablespaces.data) && tablespaces.data.length > 0)
      ? tablespaces
      : cachedTablespaces;

    // Process tablespace data with proper error handling
    const processedData = useMemo(() => {
      // Handle undefined, null, or missing data property
      if (!displayTablespaces || !displayTablespaces.data || !Array.isArray(displayTablespaces.data) || displayTablespaces.data.length === 0) {
        return { tablespaces: [], summary: { critical: 0, warning: 0, ok: 0 } };
      }

      const data = displayTablespaces.data.map(item => {
        const usage = item.usage_percentage;
        let status = 'ok';
        if (usage >= 96) status = 'critical';
        else if (usage >= 70) status = 'warning';

        return {
          ...item,
          status,
          color: statusColors[status]
        };
      });

      // Sort by usage percentage (highest first)
      data.sort((a, b) => b.usage_percentage - a.usage_percentage);

      // Filter by selected status if any
      const filtered = selectedStatus ? data.filter(item => item.status === selectedStatus) : data;

      // Summary counts
      const summary = {
        critical: data.filter(item => item.status === 'critical').length,
        warning: data.filter(item => item.status === 'warning').length,
        ok: data.filter(item => item.status === 'ok').length
      };

      return { tablespaces: filtered, summary };
    }, [displayTablespaces?.data, selectedStatus]);

    // Early return after all hooks - only if we have no data at all (not even cached)
    if (!displayTablespaces || !displayTablespaces.data || !Array.isArray(displayTablespaces.data) || displayTablespaces.data.length === 0) {
      return (
        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ margin: '0 0 12px 0', color: '#1e293b', fontSize: '18px', fontWeight: '700' }}>
            Tablespace Usage Overview
          </h3>
          <div style={{
            background: '#fff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '40px',
            textAlign: 'center',
            color: '#64748b'
          }}>
            No tablespace data available
          </div>
        </div>
      );
    }

    return (
      <div style={{
        background: '#fff',
        borderRadius: '12px',
        border: isRefreshing ? '1px solid #3b82f6' : '1px solid #e2e8f0',
        padding: '16px',
        height: '550px',
        boxShadow: isRefreshing ? '0 4px 6px rgba(59, 130, 246, 0.1)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        opacity: isRefreshing ? 0.95 : 1,
        transition: 'all 0.3s ease'
      }}>
        {/* Card Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h3 style={{ margin: 0, color: '#1e293b', fontSize: '16px', fontWeight: '700' }}>
              Tablespace Usage Overview
            </h3>
            {isRefreshing && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                background: '#dbeafe',
                borderRadius: '12px',
                fontSize: '11px',
                color: '#1d4ed8',
                fontWeight: '500'
              }}>
                <span style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  border: '2px solid #3b82f6',
                  borderTopColor: 'transparent',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite'
                }} />
                Refreshing...
              </div>
            )}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>
            Total: {displayTablespaces.summary?.total_size_gb || 0}GB |
            Count: {processedData.tablespaces.length} |
            Critical: {processedData.summary.critical}
          </div>
        </div>

        {/* Clickable Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '12px' }}>
          {/* All Card */}
          <div
            onClick={() => setSelectedStatus(null)}
            style={{
              background: selectedStatus === null ? '#eff6ff' : '#f8fafc',
              border: selectedStatus === null ? '2px solid #3b82f6' : '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '10px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              transform: selectedStatus === null ? 'scale(1.02)' : 'scale(1)'
            }}
            onMouseEnter={(e) => {
              if (selectedStatus !== null) {
                e.currentTarget.style.background = '#f1f5f9';
                e.currentTarget.style.transform = 'scale(1.02)';
              }
            }}
            onMouseLeave={(e) => {
              if (selectedStatus !== null) {
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.transform = 'scale(1)';
              }
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: '700', color: selectedStatus === null ? '#3b82f6' : '#64748b', marginBottom: '2px' }}>
              {processedData.summary.ok + processedData.summary.warning + processedData.summary.critical}
            </div>
            <div style={{ fontSize: '10px', color: selectedStatus === null ? '#3b82f6' : '#64748b', fontWeight: '500' }}>
              All
            </div>
          </div>

          {/* Healthy Card */}
          <div
            onClick={() => setSelectedStatus('ok')}
            style={{
              background: selectedStatus === 'ok' ? '#ecfdf5' : '#f8fafc',
              border: selectedStatus === 'ok' ? '2px solid #10b981' : '1px solid #dcfce7',
              borderRadius: '6px',
              padding: '10px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              transform: selectedStatus === 'ok' ? 'scale(1.02)' : 'scale(1)'
            }}
            onMouseEnter={(e) => {
              if (selectedStatus !== 'ok') {
                e.currentTarget.style.background = '#f0fdf4';
                e.currentTarget.style.transform = 'scale(1.02)';
              }
            }}
            onMouseLeave={(e) => {
              if (selectedStatus !== 'ok') {
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.transform = 'scale(1)';
              }
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: '700', color: statusColors.ok, marginBottom: '2px' }}>
              {processedData.summary.ok}
            </div>
            <div style={{ fontSize: '10px', color: selectedStatus === 'ok' ? statusColors.ok : '#64748b', fontWeight: '500' }}>
              Healthy
            </div>
          </div>

          {/* Warning Card */}
          <div
            onClick={() => setSelectedStatus('warning')}
            style={{
              background: selectedStatus === 'warning' ? '#fffbeb' : '#f8fafc',
              border: selectedStatus === 'warning' ? '2px solid #f59e0b' : '1px solid #fef3c7',
              borderRadius: '6px',
              padding: '10px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              transform: selectedStatus === 'warning' ? 'scale(1.02)' : 'scale(1)'
            }}
            onMouseEnter={(e) => {
              if (selectedStatus !== 'warning') {
                e.currentTarget.style.background = '#fefce8';
                e.currentTarget.style.transform = 'scale(1.02)';
              }
            }}
            onMouseLeave={(e) => {
              if (selectedStatus !== 'warning') {
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.transform = 'scale(1)';
              }
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: '700', color: statusColors.warning, marginBottom: '2px' }}>
              {processedData.summary.warning}
            </div>
            <div style={{ fontSize: '10px', color: selectedStatus === 'warning' ? statusColors.warning : '#64748b', fontWeight: '500' }}>
              Warning
            </div>
          </div>

          {/* Critical Card */}
          <div
            onClick={() => setSelectedStatus('critical')}
            style={{
              background: selectedStatus === 'critical' ? '#fef2f2' : '#f8fafc',
              border: selectedStatus === 'critical' ? '2px solid #ef4444' : '1px solid #fecaca',
              borderRadius: '6px',
              padding: '10px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              transform: selectedStatus === 'critical' ? 'scale(1.02)' : 'scale(1)'
            }}
            onMouseEnter={(e) => {
              if (selectedStatus !== 'critical') {
                e.currentTarget.style.background = '#fee2e2';
                e.currentTarget.style.transform = 'scale(1.02)';
              }
            }}
            onMouseLeave={(e) => {
              if (selectedStatus !== 'critical') {
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.transform = 'scale(1)';
              }
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: '700', color: statusColors.critical, marginBottom: '2px' }}>
              {processedData.summary.critical}
            </div>
            <div style={{ fontSize: '10px', color: selectedStatus === 'critical' ? statusColors.critical : '#64748b', fontWeight: '500' }}>
              Critical
            </div>
          </div>
        </div>

        {/* Modern Table */}
        <div style={{ 
          background: '#f8fafc', 
          borderRadius: '8px', 
          border: '1px solid #e2e8f0', 
          overflow: 'hidden',
          flex: 1,
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Table Header */}
          <div style={{ 
            background: '#e2e8f0', 
            padding: '10px 12px', 
            borderBottom: '1px solid #cbd5e1',
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr 100px',
            gap: '12px',
            fontSize: '11px',
            fontWeight: '600',
            color: '#374151'
          }}>
            <div>Tablespace Name</div>
            <div>Used</div>
            <div>Total</div>
            <div>Usage %</div>
            <div>Status</div>
          </div>

          {/* Table Body */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {processedData.tablespaces.map((item, index) => (
              <div 
                key={item.tablespace_name}
                style={{ 
                  padding: '10px 12px', 
                  borderBottom: index !== processedData.tablespaces.length - 1 ? '1px solid #e2e8f0' : 'none',
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr 1fr 100px',
                  gap: '12px',
                  alignItems: 'center',
                  fontSize: '12px',
                  background: hoveredTablespace === index ? '#f1f5f9' : '#f8fafc',
                  transition: 'background 0.2s',
                  cursor: 'pointer'
                }}
                onMouseEnter={() => setHoveredTablespace(index)}
                onMouseLeave={() => setHoveredTablespace(null)}
                onClick={() => {
                  setSelectedTablespace(item);
                  setShowModal(true);
                }}
              >
                <div style={{ 
                  fontWeight: '500', 
                  color: '#1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <div style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: item.color
                  }}></div>
                  {item.tablespace_name}
                </div>
                <div style={{ color: '#64748b' }}>
                  {item.used_space_mb != null ? `${(item.used_space_mb / 1024).toFixed(1)} GB` : 'N/A'}
                </div>
                <div style={{ color: '#64748b' }}>
                  {item.total_space_mb != null ? `${(item.total_space_mb / 1024).toFixed(1)} GB` : 'N/A'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    flex: 1,
                    height: '6px',
                    background: '#e2e8f0',
                    borderRadius: '3px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${Math.min(item.usage_percentage || 0, 100)}%`,
                      height: '100%',
                      background: item.color,
                      borderRadius: '3px',
                      transition: 'width 0.3s ease'
                    }}></div>
                  </div>
                  <span style={{ 
                    minWidth: '45px', 
                    textAlign: 'right',
                    fontWeight: '600',
                    color: item.color
                  }}>
                    {(item.usage_percentage || 0).toFixed(1)}%
                  </span>
                </div>
                <div>
                  <span style={{
                    padding: '4px 8px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: '500',
                    background: item.status === 'critical' ? '#fef2f2' : 
                               item.status === 'warning' ? '#fffbeb' : '#ecfdf5',
                    color: item.color,
                    border: `1px solid ${item.status === 'critical' ? '#fecaca' : 
                                        item.status === 'warning' ? '#fef3c7' : '#bbf7d0'}`
                  }}>
                    {item.status === 'critical' ? 'Critical' : 
                     item.status === 'warning' ? 'Warning' : 'Healthy'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tablespace Details Modal */}
        {showModal && selectedTablespace && (
          <TablespaceDetailsModal
            tablespace={selectedTablespace}
            connectedDatabase={connectedDatabase}
            onClose={() => {
              setShowModal(false);
              setSelectedTablespace(null);
            }}
          />
        )}
      </div>
    );
  };

  // Real-time monitoring dashboard component
  const RealTimeMonitoringDashboard = ({
    databaseId,
    databaseName,
    clientName,
    connectedDatabase,
    databases,
    blockingSessions,
    blockingLoading,
    blockingError,
    fetchBlockingSessions,
    selectedBlockingSession,
    setSelectedBlockingSession
  }) => {
    const [monitoringData, setMonitoringData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [autoRefresh, setAutoRefresh] = useState(true);
    const [refreshInterval, setRefreshInterval] = useState(30000); // 30 seconds
    const [countdown, setCountdown] = useState(null);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Load cached monitoring data on mount
    useEffect(() => {
      if (databaseId) {
        const cacheKey = `monitoring_data_${databaseId}`;
        const cachedData = localStorage.getItem(cacheKey);
        if (cachedData) {
          try {
            const parsed = JSON.parse(cachedData);
            console.log('📦 Loaded cached monitoring data:', parsed);
            setMonitoringData(parsed);
            setLoading(false);
          } catch (err) {
            console.error('Failed to parse cached monitoring data:', err);
          }
        }
      }
    }, [databaseId]);

    // Fallback function to fetch data from individual endpoints
    const fetchIndividualEndpoints = async (api) => {
      // Validate database ID
      if (!databaseId) {
        console.warn('fetchIndividualEndpoints called with invalid databaseId:', databaseId);
        return null;
      }

      console.log('Attempting to fetch from individual endpoints as fallback...');
      const monitoringData = {
        success: true,
        database_info: {
          id: databaseId,
          client_name: 'Individual Endpoints',
          db_name: 'Database',
          hostname: 'unknown',
          port: null
        },
        monitoring_data: {}
      };

      // Track which endpoints succeed for better error reporting
      let successCount = 0;
      const totalEndpoints = 6;
      const failedEndpoints = [];
      const successfulEndpoints = [];

      // Try tablespaces endpoint (most important)
      try {
        const tablespaceResponse = await api.get(`/api/auth/monitoring/tablespaces/?database_id=${databaseId}`, { timeout: 10000 });
        if (tablespaceResponse.data.success) {
          monitoringData.monitoring_data.tablespaces = {
            data: tablespaceResponse.data.tablespaces || [],
            summary: tablespaceResponse.data.summary || {}
          };
          monitoringData.database_info = tablespaceResponse.data.database_info || monitoringData.database_info;
          successCount++;
          successfulEndpoints.push('tablespaces');
        } else {
          failedEndpoints.push('tablespaces');
        }
      } catch (err) {
        console.warn('❌ Tablespace endpoint failed:', err.message);
        monitoringData.monitoring_data.tablespaces = { data: [], summary: {} };
        failedEndpoints.push('tablespaces');
      }

      // Try performance endpoint
      try {
        const performanceResponse = await api.get(`/api/auth/monitoring/performance/?database_id=${databaseId}`, { timeout: 15000 });
        if (performanceResponse.data.success) {
          monitoringData.monitoring_data.performance_metrics = performanceResponse.data.performance_metrics || {};
          successCount++;
          successfulEndpoints.push('performance');
        } else {
          failedEndpoints.push('performance');
        }
      } catch (err) {
        console.warn('❌ Performance endpoint failed:', err.message);
        monitoringData.monitoring_data.performance_metrics = {};
        failedEndpoints.push('performance');
      }

      // Try storage endpoint
      try {
        const storageResponse = await api.get(`/api/auth/monitoring/storage/?database_id=${databaseId}`, { timeout: 12000 });
        if (storageResponse.data.success) {
          monitoringData.monitoring_data.storage_statistics = storageResponse.data.storage_statistics || {};
          successCount++;
          successfulEndpoints.push('storage');
        } else {
          failedEndpoints.push('storage');
        }
      } catch (err) {
        console.warn('❌ Storage endpoint failed:', err.message);
        monitoringData.monitoring_data.storage_statistics = {};
        failedEndpoints.push('storage');
      }

      // Try blocking sessions endpoint
      try {
        const blockingResponse = await api.get(`/api/auth/monitoring/blocking-sessions/?database_id=${databaseId}`, { timeout: 12000 });
        if (blockingResponse.data.success) {
          monitoringData.monitoring_data.blocking_sessions = {
            data: blockingResponse.data.blocking_sessions || [],
            summary: blockingResponse.data.summary || {}
          };
          successCount++;
          successfulEndpoints.push('blocking_sessions');
        } else {
          failedEndpoints.push('blocking_sessions');
        }
      } catch (err) {
        console.warn('❌ Blocking sessions endpoint failed:', err.message);
        monitoringData.monitoring_data.blocking_sessions = { data: [], summary: {} };
        failedEndpoints.push('blocking_sessions');
      }

      // Try long running sessions endpoint
      try {
        const longRunningResponse = await api.get(`/api/auth/monitoring/long-running-sessions/?database_id=${databaseId}`, { timeout: 12000 });
        if (longRunningResponse.data.success) {
          monitoringData.monitoring_data.long_running_sessions = {
            data: longRunningResponse.data.long_running_sessions || [],
            summary: longRunningResponse.data.summary || {}
          };
          successCount++;
          successfulEndpoints.push('long_running_sessions');
        } else {
          failedEndpoints.push('long_running_sessions');
        }
      } catch (err) {
        console.warn('❌ Long running sessions endpoint failed:', err.message);
        monitoringData.monitoring_data.long_running_sessions = { data: [], summary: {} };
        failedEndpoints.push('long_running_sessions');
      }

      // Try mount space endpoint (least critical)
      try {
        const mountResponse = await api.get(`/api/auth/monitoring/mount-space/?database_id=${databaseId}`, { timeout: 25000 });
        console.log('📡 Mount space response received:', mountResponse.data);

        if (mountResponse.data.success) {
          monitoringData.monitoring_data.mount_space = mountResponse.data.mount_space_data || {};
          console.log('✅ Mount space data:', monitoringData.monitoring_data.mount_space);

          // Check if data contains an error within it
          if (monitoringData.monitoring_data.mount_space.error) {
            console.warn('⚠️ Mount space returned with error:', monitoringData.monitoring_data.mount_space.error);
            console.log('Error details:', monitoringData.monitoring_data.mount_space.details);
          }

          successCount++;
          successfulEndpoints.push('mount_space');
        } else {
          console.warn('❌ Mount space endpoint returned success=false');
          failedEndpoints.push('mount_space');
        }
      } catch (err) {
        console.error('❌ Mount space endpoint failed with exception:', err);
        console.error('Error details:', err.response?.data || err.message);
        monitoringData.monitoring_data.mount_space = {
          error: 'Mount space data unavailable',
          details: err.response?.data?.error || err.message
        };
        failedEndpoints.push('mount_space');
      }

      // Add success rate to monitoring data for user feedback
      monitoringData.fallback_info = {
        endpoints_successful: successCount,
        total_endpoints: totalEndpoints,
        success_rate: Math.round((successCount / totalEndpoints) * 100),
        successful_endpoints: successfulEndpoints,
        failed_endpoints: failedEndpoints
      };

      // Log detailed endpoint status
      console.log(`📊 Monitoring Endpoints Status: ${successCount}/${totalEndpoints} working`);
      console.log('✅ Successful endpoints:', successfulEndpoints);
      console.log('❌ Failed endpoints:', failedEndpoints);

      return monitoringData;
    };

    // Fetch monitoring data with extended timeout for comprehensive data
    const fetchMonitoringData = async () => {
      // Validate database ID before making any API calls
      if (!databaseId) {
        console.warn('fetchMonitoringData called with invalid databaseId:', databaseId);
        setError('No database selected for monitoring');
        setLoading(false);
        return;
      }

      try {
        // If we have cached data, show it and set refreshing state instead of loading
        if (monitoringData) {
          setIsRefreshing(true);
        }
        setCountdown(3);
        setError(null);
        const api = (await import('../services/api.js')).default;
        
        // Try comprehensive endpoint first with reasonable timeout  
        let response;
        try {
          response = await api.get(`/api/auth/monitoring/comprehensive/?database_id=${databaseId}`, {
            timeout: 20000  // 20 seconds - reasonable for database operations
          });
        } catch (comprehensiveErr) {
          console.warn('Comprehensive endpoint failed, trying individual endpoints:', comprehensiveErr.message);
          
          // Fallback to individual endpoints
          const fallbackData = await fetchIndividualEndpoints(api);
          if (!fallbackData) {
            setError('No database selected for monitoring');
            return;
          }
          setMonitoringData(fallbackData);

          // Save to cache
          try {
            const cacheKey = `monitoring_data_${databaseId}`;
            localStorage.setItem(cacheKey, JSON.stringify(fallbackData));
            console.log('💾 Saved fallback monitoring data to cache');
          } catch (cacheErr) {
            console.warn('Failed to cache fallback monitoring data:', cacheErr);
          }

          // More user-friendly error message based on success rate
          const successRate = fallbackData.fallback_info?.success_rate || 0;
          const successfulEndpoints = fallbackData.fallback_info?.endpoints_successful || 0;
          const totalEndpoints = fallbackData.fallback_info?.total_endpoints || 6;
          const failedEndpoints = fallbackData.fallback_info?.failed_endpoints || [];

          if (successRate >= 80) {
            setError(null); // Don't show error if most endpoints work
          } else if (successRate >= 50) {
            const failedNames = failedEndpoints.map(name => name.replace('_', ' ')).join(', ');
            setError(`Some monitoring components unavailable (${successfulEndpoints}/${totalEndpoints} working). Failed: ${failedNames}`);
          } else if (successRate > 0) {
            const failedNames = failedEndpoints.map(name => name.replace('_', ' ')).join(', ');
            setError(`Limited monitoring data (${successfulEndpoints}/${totalEndpoints} components available). Failed: ${failedNames}`);
          } else {
            // If all endpoints failed, provide offline data
            const mockData = {
              success: true,
              database_info: {
                id: databaseId,
                client_name: 'Offline Mode',
                db_name: 'Mock Database',
                hostname: 'unavailable',
                port: null
              },
              monitoring_data: {
                tablespaces: {
                  data: [
                    {
                      tablespace_name: 'SYSTEM',
                      total_space_mb: 1024,
                      used_space_mb: 512,
                      free_space_mb: 512,
                      usage_percentage: 50,
                      status: 'ONLINE',
                      contents: 'PERMANENT',
                      extent_management: 'LOCAL',
                      segment_space_management: 'AUTO'
                    }
                  ],
                  summary: {
                    total_tablespaces: 1,
                    high_usage_count: 0,
                    total_size_gb: 1,
                    total_used_gb: 0.5
                  }
                },
                storage_statistics: {
                  total_database_size_gb: 10,
                  total_datafiles: 5,
                  archive_logs_24h: 100,
                  redo_log_groups: 3
                },
                mount_space: {
                  error: 'Mount space monitoring unavailable in offline mode'
                },
                blocking_sessions: { data: [], summary: { total_blocking_sessions: 0 } },
                long_running_sessions: { data: [], summary: { total_long_running: 0 } },
                performance_metrics: {
                  cpu_metrics: { host_cpu_utilization: 25 },
                  total_sessions: 10,
                  active_sessions: 3,
                  buffer_hit_ratio: 95
                }
              }
            };
            setMonitoringData(mockData);
            setError('Database connection unavailable. Using offline mode with sample data.');
          }
          return;
        }
        
        if (response.data.success) {
          console.log('Monitoring data received:', response.data);
          
          // Ensure monitoring_data exists
          if (!response.data.monitoring_data) {
            response.data.monitoring_data = {};
          }
          
          // Check mount space data from comprehensive endpoint
          if (response.data.monitoring_data.mount_space) {
            console.log('📦 Mount space data from comprehensive endpoint:', response.data.monitoring_data.mount_space);

            // Check if it contains an error
            if (response.data.monitoring_data.mount_space.error) {
              console.warn('⚠️ Mount space has error:', response.data.monitoring_data.mount_space.error);
              if (response.data.monitoring_data.mount_space.details) {
                console.log('Error details:', response.data.monitoring_data.mount_space.details);
              }
            }
          } else {
            // If mount space data is missing, try to fetch it separately
            console.log('Mount space data missing from comprehensive endpoint, attempting separate fetch...');
            try {
              const mountResponse = await api.get(`/api/auth/monitoring/mount-space/?database_id=${databaseId}`, {
                timeout: 25000
              });
              if (mountResponse.data.success && mountResponse.data.mount_space_data) {
                response.data.monitoring_data.mount_space = mountResponse.data.mount_space_data;
                console.log('✅ Mount space data fetched separately:', mountResponse.data.mount_space_data);

                // Check for errors in the separately fetched data
                if (response.data.monitoring_data.mount_space.error) {
                  console.warn('⚠️ Separately fetched mount space has error:', response.data.monitoring_data.mount_space.error);
                }
              }
            } catch (mountErr) {
              console.error('❌ Could not fetch mount space data separately:', mountErr);
              console.error('Mount error details:', mountErr.response?.data || mountErr.message);
              
              // If it's a paramiko error, provide helpful message and mock data for testing
              if (mountErr.message && mountErr.message.includes('paramiko')) {
                console.warn('Paramiko SSH library missing on backend. Using mock data for testing.');
                response.data.monitoring_data.mount_space = {
                  error: "Backend missing paramiko library for SSH connections",
                  all_filesystems: [
                    {
                      filesystem: "/dev/mapper/ol-root",
                      mount_point: "/",
                      used_percent: "88",
                      available: "3.1G"
                    },
                    {
                      filesystem: "/dev/mapper/ol-var", 
                      mount_point: "/var",
                      used_percent: "80",
                      available: "2.0G"
                    },
                    {
                      filesystem: "/dev/mapper/oracle--home-vol_home",
                      mount_point: "/oradata", 
                      used_percent: "53",
                      available: "89G"
                    },
                    {
                      filesystem: "uspdc_oracleDB_nfs_lif2:/uspdc_ebdbd03_nfsoradata2",
                      mount_point: "/oradata2",
                      used_percent: "37", 
                      available: "2.5T"
                    },
                    {
                      filesystem: "uspdc_oracleDB_nfs_lif2:/uspdc_devebnfs02",
                      mount_point: "/mnt/data",
                      used_percent: "70",
                      available: "2.0T"
                    },
                    {
                      filesystem: "/dev/mapper/ol-home",
                      mount_point: "/home", 
                      used_percent: "20",
                      available: "5.5G"
                    },
                    {
                      filesystem: "/dev/sda1",
                      mount_point: "/boot",
                      used_percent: "28", 
                      available: "738M"
                    }
                  ]
                };
              } else {
                // Set a default empty structure to avoid errors
                response.data.monitoring_data.mount_space = { 
                  error: `Mount space fetch failed: ${mountErr.message}`,
                  all_filesystems: []
                };
              }
            }
          }
          
          setMonitoringData(response.data);

          // Save to cache
          try {
            const cacheKey = `monitoring_data_${databaseId}`;
            localStorage.setItem(cacheKey, JSON.stringify(response.data));
            console.log('💾 Saved monitoring data to cache');
          } catch (cacheErr) {
            console.warn('Failed to cache monitoring data:', cacheErr);
          }

          // Debug mount space data
          if (response.data.monitoring_data?.mount_space) {
            console.log('Mount space data final:', response.data.monitoring_data.mount_space);
          } else {
            console.warn('No mount space data available after all attempts');
          }
        } else {
          setError(response.data.error || 'Failed to load monitoring data');
        }
      } catch (err) {
        console.error('Error fetching monitoring data:', err);
        
        // Provide fallback mock data when API is unavailable
        const mockData = {
          success: true,
          database_info: {
            id: databaseId,
            client_name: 'Offline Mode',
            db_name: 'Mock Database',
            hostname: 'unavailable',
            port: null
          },
          monitoring_data: {
            tablespaces: {
              data: [
                {
                  tablespace_name: 'SYSTEM',
                  total_space_mb: 1024,
                  used_space_mb: 512,
                  free_space_mb: 512,
                  usage_percentage: 50,
                  status: 'ONLINE',
                  contents: 'PERMANENT',
                  extent_management: 'LOCAL',
                  segment_space_management: 'AUTO'
                },
                {
                  tablespace_name: 'USERS',
                  total_space_mb: 2048,
                  used_space_mb: 1024,
                  free_space_mb: 1024,
                  usage_percentage: 50,
                  status: 'ONLINE',
                  contents: 'PERMANENT',
                  extent_management: 'LOCAL',
                  segment_space_management: 'AUTO'
                }
              ],
              summary: {
                total_tablespaces: 2,
                high_usage_count: 0,
                total_size_gb: 3,
                total_used_gb: 1.5
              }
            },
            storage_statistics: {
              total_database_size_gb: 10,
              total_datafiles: 5,
              total_tempfile_size_gb: 2,
              total_tempfiles: 2,
              archive_logs_24h: 100,
              archive_size_mb: 500,
              redo_log_groups: 3,
              redo_log_size_mb: 150
            },
            mount_space: {
              error: 'Mount space monitoring unavailable in offline mode'
            },
            blocking_sessions: {
              data: [],
              summary: {
                total_blocking_sessions: 0,
                critical_blocks: 0
              }
            },
            long_running_sessions: {
              data: [],
              summary: {
                total_long_running: 0,
                very_long_running: 0
              }
            },
            performance_metrics: {
              cpu_metrics: {
                host_cpu_utilization: 25,
                database_cpu_ratio: 15,
                physical_reads_per_sec: 100,
                physical_writes_per_sec: 50,
                transactions_per_sec: 20
              },
              total_sessions: 10,
              active_sessions: 3,
              inactive_sessions: 7,
              user_sessions: 5,
              buffer_hit_ratio: 95
            }
          },
          timestamp: {
            retrieved_at: 'offline_mode',
            timezone: 'UTC'
          }
        };
        
        if (err.code === 'ECONNABORTED') {
          setError('Request timed out. Showing offline data. Server is taking too long to respond.');
          setMonitoringData(mockData);
        } else if (err.response?.status === 404) {
          setError('Monitoring endpoint not found. Showing offline data.');
          setMonitoringData(mockData);
        } else if (err.response?.status === 500) {
          setError('Server error occurred. Showing offline data.');
          setMonitoringData(mockData);
        } else {
          setError(`${err.response?.data?.error || err.message || 'Failed to load monitoring data'}. Showing offline data.`);
          setMonitoringData(mockData);
        }
      } finally {
        setLoading(false);
        setIsRefreshing(false);
        setCountdown(null);
      }
    };

    // Countdown timer effect
    useEffect(() => {
      if (countdown !== null && countdown > 0) {
        const timer = setTimeout(() => {
          setCountdown(countdown - 1);
        }, 1000);
        return () => clearTimeout(timer);
      }
    }, [countdown]);

    // Auto-refresh logic
    useEffect(() => {
      // Only fetch data if we have a valid database ID
      if (databaseId) {
        fetchMonitoringData();
        
        let interval;
        if (autoRefresh && refreshInterval > 0) {
          interval = setInterval(fetchMonitoringData, refreshInterval);
        }

        return () => {
          if (interval) clearInterval(interval);
        };
      }
    }, [databaseId, autoRefresh, refreshInterval]);

    // Always render the monitoring components, even during initial load
    const data = monitoringData?.monitoring_data || {};
    const dbInfo = monitoringData?.database_info || {};

    return (
      <ContentSection>
        <SectionHeader>
          <div className="section-title">
            <h2>Monitoring Dashboard - {databaseName}</h2>
            <div className="badge" style={{ background: '#dcfce7', color: '#166534', borderColor: '#bbf7d0' }}>
              <CheckCircle size={16} style={{ marginRight: '8px' }} />
              Connected
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
              <input 
                type="checkbox" 
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Auto-refresh
            </label>
            <select 
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(parseInt(e.target.value))}
              style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #e2e8f0' }}
            >
              <option value={15000}>15s</option>
              <option value={30000}>30s</option>
              <option value={60000}>1m</option>
              <option value={300000}>5m</option>
            </select>
            <ActionButton onClick={() => { setLoading(true); fetchMonitoringData(); }}>
              <RotateCw size={16} />
              Refresh
            </ActionButton>
          </div>
        </SectionHeader>

        {/* Error Banner */}
        {error && (
          <AlertBanner type="error">
            {error}
            <ActionButton
              onClick={() => { setLoading(true); fetchMonitoringData(); }}
              style={{ marginLeft: '12px', padding: '6px 12px', fontSize: '13px' }}
            >
              <RotateCw size={14} />
              Retry
            </ActionButton>
          </AlertBanner>
        )}

        {/* Refreshing Indicator */}
        {countdown !== null && countdown > 0 && (
          <div style={{
            padding: '12px 32px',
            background: 'linear-gradient(135deg, #dbeafe, #bfdbfe)',
            border: '1px solid #3b82f6',
            borderRadius: '8px',
            margin: '0 0 16px 0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}>
            <RotateCw size={18} style={{ color: '#1d4ed8', animation: 'spin 1s linear infinite' }} />
            <span style={{ color: '#1e40af', fontWeight: '600', fontSize: '13px' }}>
              {countdown !== null && countdown > 0
                ? `Refreshing data in ${countdown} second${countdown !== 1 ? 's' : ''}...`
                : 'Refreshing data...'
              }
            </span>
          </div>
        )}

        {/* Removed dummy performance metrics cards - replaced with real CPU monitoring below */}

        {/* Tablespace and Mount Space Side-by-Side Layout - Row 1 */}
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', width: '100%', alignItems: 'flex-start' }}>
          {/* Tablespace Card - 60% */}
          <div style={{ flex: '0 0 60%', minWidth: 0, marginLeft: '1%' }}>
            <TablespacePieChart tablespaces={data?.tablespaces} connectedDatabase={connectedDatabase} />
          </div>

          {/* Mount Space Card - 40% */}
          <div style={{ flex: '0 0 40%', minWidth: 0 }}>
            <MountSpaceCard mountSpace={data?.mount_space} />
          </div>
        </div>

        {/* CPU Utilization & Long Running Sessions - Side by Side 50:50 - Row 2 */}
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', width: '100%', alignItems: 'flex-start' }}>
          {/* CPU Utilization Chart - 50% */}
          <div style={{ flex: '1', minWidth: 0 }}>
            <CpuUtilizationChart
              connectedDatabase={connectedDatabase}
              databases={databases}
            />
          </div>

          {/* Long Running Sessions - 50% */}
          <div style={{ flex: '1', minWidth: 0 }}>
            {loading ? (
              <CardLoadingState minHeight="340px">
                <div className="loading-dots">
                  <div className="dot"></div>
                  <div className="dot"></div>
                  <div className="dot"></div>
                </div>
                <div className="loading-text">Loading long running sessions...</div>
              </CardLoadingState>
            ) : data?.long_running_sessions?.summary?.total_long_running > 0 ? (
              <div style={{
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                padding: '24px',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
                height: '340px',
                display: 'flex',
                flexDirection: 'column'
              }}>
                <h3 style={{ margin: '0 0 16px 0', color: '#1e293b', fontSize: '18px', fontWeight: '700' }}>
                  Long Running Sessions ({data.long_running_sessions.summary.total_long_running})
                </h3>
                <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden', flex: '1' }}>
                  <div style={{ maxHeight: '100%', overflowY: 'auto' }}>
                    {data.long_running_sessions.data.slice(0, 5).map((session, index) => (
                      <div key={`${session.sid}-${session.serial}-${index}`} style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', fontSize: '13px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <div>
                            <span style={{ fontWeight: '600' }}>SID {session.sid}</span>
                            <span style={{ marginLeft: '12px', color: '#64748b' }}>{session.username}</span>
                          </div>
                          <div style={{
                            color: session.duration_minutes > 120 ? '#dc2626' : '#f59e0b',
                            fontWeight: '600',
                            fontSize: '12px'
                          }}>
                            {session.duration_minutes.toFixed(0)}min
                          </div>
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {session.program}
                        </div>
                        {session.sql_text && session.sql_text !== 'No SQL available' && (
                          <div style={{
                            fontSize: '11px',
                            color: '#64748b',
                            fontFamily: 'monospace',
                            background: '#f8fafc',
                            padding: '4px 6px',
                            borderRadius: '3px',
                            marginTop: '4px',
                            maxHeight: '40px',
                            overflow: 'hidden'
                          }}>
                            {session.sql_text.substring(0, 80)}...
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div style={{
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                padding: '24px',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
                height: '340px',
                display: 'flex',
                flexDirection: 'column'
              }}>
                <h3 style={{ margin: '0 0 16px 0', color: '#1e293b', fontSize: '18px', fontWeight: '700' }}>
                  Long Running Sessions (0)
                </h3>
                <div style={{
                  flex: '1',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  textAlign: 'center'
                }}>
                  <Shield size={48} style={{ marginBottom: '12px', opacity: 0.5 }} />
                  <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '4px' }}>
                    No Long Running Sessions
                  </div>
                  <div style={{ fontSize: '12px' }}>
                    All sessions are performing optimally
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Storage Statistics & Blocking Sessions Row */}
        <div style={{
          display: 'flex',
          gap: '16px',
          marginBottom: '24px',
          flexWrap: 'wrap'
        }}>
          {/* Storage Statistics - 50% width */}
          <div style={{
            flex: '1',
            minWidth: '300px',
            background: '#fff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
          }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#1e293b', fontSize: '18px', fontWeight: '700' }}>Storage Statistics</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px' }}>
              <div style={{
                padding: '12px',
                background: 'linear-gradient(135deg, #f8fafc, #fff)',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                textAlign: 'center'
              }}>
                <div style={{ color: '#64748b', fontSize: '11px', marginBottom: '4px', fontWeight: '500' }}>Database Size</div>
                <div style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b' }}>
                  {data?.storage_statistics?.total_database_size_gb?.toFixed(1) || '0'}
                </div>
                <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>GB</div>
              </div>
              <div style={{
                padding: '12px',
                background: 'linear-gradient(135deg, #eff6ff, #f0f9ff)',
                borderRadius: '8px',
                border: '1px solid #bfdbfe',
                textAlign: 'center'
              }}>
                <div style={{ color: '#1e40af', fontSize: '11px', marginBottom: '4px', fontWeight: '500' }}>Data Files</div>
                <div style={{ fontSize: '18px', fontWeight: '700', color: '#3b82f6' }}>
                  {data?.storage_statistics?.total_datafiles || 0}
                </div>
                <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>files</div>
              </div>
              <div style={{
                padding: '12px',
                background: 'linear-gradient(135deg, #fffbeb, #fef3c7)',
                borderRadius: '8px',
                border: '1px solid #fed7aa',
                textAlign: 'center'
              }}>
                <div style={{ color: '#92400e', fontSize: '11px', marginBottom: '4px', fontWeight: '500' }}>Archive Logs</div>
                <div style={{ fontSize: '18px', fontWeight: '700', color: '#f59e0b' }}>
                  {data?.storage_statistics?.archive_logs_24h || 0}
                </div>
                <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>24h</div>
              </div>
              <div style={{
                padding: '12px',
                background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)',
                borderRadius: '8px',
                border: '1px solid #a7f3d0',
                textAlign: 'center'
              }}>
                <div style={{ color: '#065f46', fontSize: '11px', marginBottom: '4px', fontWeight: '500' }}>Redo Logs</div>
                <div style={{ fontSize: '18px', fontWeight: '700', color: '#10b981' }}>
                  {data?.storage_statistics?.redo_log_size_mb?.toFixed(0) || 0}
                </div>
                <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>MB</div>
              </div>
            </div>
          </div>

          {/* Blocking Sessions - 50% width */}
          <div style={{
            flex: '1',
            minWidth: '300px',
            background: '#fff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
          }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: '0', color: '#1e293b', fontSize: '18px', fontWeight: '700' }}>
                Blocking Sessions
              </h3>
            </div>

            {blockingLoading ? (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '40px 20px',
                minHeight: '200px'
              }}>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                  <div style={{
                    width: '12px',
                    height: '12px',
                    background: '#3b82f6',
                    borderRadius: '50%',
                    animation: 'pulse-dot 1.4s infinite ease-in-out',
                    animationDelay: '0s'
                  }}></div>
                  <div style={{
                    width: '12px',
                    height: '12px',
                    background: '#3b82f6',
                    borderRadius: '50%',
                    animation: 'pulse-dot 1.4s infinite ease-in-out',
                    animationDelay: '0.2s'
                  }}></div>
                  <div style={{
                    width: '12px',
                    height: '12px',
                    background: '#3b82f6',
                    borderRadius: '50%',
                    animation: 'pulse-dot 1.4s infinite ease-in-out',
                    animationDelay: '0.4s'
                  }}></div>
                </div>
                <div style={{ color: '#64748b', fontSize: '14px', fontWeight: '500' }}>
                  Loading blocking sessions...
                </div>
              </div>
            ) : blockingError ? (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                padding: '12px',
                marginBottom: '16px'
              }}>
                <div style={{ color: '#991b1b', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
                  ⚠️ Error Loading Blocking Sessions
                </div>
                <div style={{ color: '#7f1d1d', fontSize: '11px', marginBottom: '8px' }}>
                  {blockingError}
                </div>
                <div style={{ color: '#6b7280', fontSize: '10px', borderTop: '1px solid #fecaca', paddingTop: '8px' }}>
                  <strong>Troubleshooting:</strong><br/>
                  • Check browser console for detailed logs<br/>
                  • Verify backend server is running on correct port<br/>
                  • Ensure database connection is active<br/>
                  • Database ID: {connectedDatabase}
                </div>
              </div>
            ) : (
              <>
                {/* Status Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: '16px' }}>
                  <div style={{
                    padding: '12px',
                    background: blockingSessions?.length > 0
                      ? 'linear-gradient(135deg, #fef2f2, #fee2e2)'
                      : 'linear-gradient(135deg, #ecfdf5, #d1fae5)',
                    borderRadius: '8px',
                    border: blockingSessions?.length > 0
                      ? '1px solid #fecaca'
                      : '1px solid #a7f3d0',
                    textAlign: 'center'
                  }}>
                    <div style={{
                      color: blockingSessions?.length > 0 ? '#991b1b' : '#065f46',
                      fontSize: '11px',
                      marginBottom: '4px',
                      fontWeight: '500'
                    }}>Active Blocks</div>
                    <div style={{
                      fontSize: '18px',
                      fontWeight: '700',
                      color: blockingSessions?.length > 0 ? '#dc2626' : '#10b981'
                    }}>
                      {blockingSessions?.length || 0}
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>sessions</div>
                  </div>
                  <div style={{
                    padding: '12px',
                    background: (blockingSessions?.filter(bs => bs.wait_time_minutes > 10).length > 0)
                      ? 'linear-gradient(135deg, #fffbeb, #fef3c7)'
                      : 'linear-gradient(135deg, #f8fafc, #fff)',
                    borderRadius: '8px',
                    border: (blockingSessions?.filter(bs => bs.wait_time_minutes > 10).length > 0)
                      ? '1px solid #fed7aa'
                      : '1px solid #e2e8f0',
                    textAlign: 'center'
                  }}>
                    <div style={{
                      color: (blockingSessions?.filter(bs => bs.wait_time_minutes > 10).length > 0) ? '#92400e' : '#64748b',
                      fontSize: '11px',
                      marginBottom: '4px',
                      fontWeight: '500'
                    }}>Critical (&gt;10min)</div>
                    <div style={{
                      fontSize: '18px',
                      fontWeight: '700',
                      color: (blockingSessions?.filter(bs => bs.wait_time_minutes > 10).length > 0) ? '#f59e0b' : '#64748b'
                    }}>
                      {blockingSessions?.filter(bs => bs.wait_time_minutes > 10).length || 0}
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>sessions</div>
                  </div>
                </div>

                {/* Recent Blocking Sessions List */}
                <div style={{
                  background: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  maxHeight: '120px',
                  overflowY: 'auto'
                }}>
                  <div style={{
                    padding: '8px 12px',
                    borderBottom: '1px solid #e2e8f0',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#64748b',
                    background: '#fff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <span>All Blocking Activity</span>
                    {blockingSessions?.length > 3 && (
                      <span style={{ fontSize: '10px', color: '#64748b' }}>
                        +{blockingSessions.length - 3} more
                      </span>
                    )}
                  </div>
                  {blockingSessions && blockingSessions.length > 0 ? (
                    blockingSessions.slice(0, 3).map((bs, index) => (
                      <div
                        key={index}
                        style={{
                          padding: '8px 12px',
                          borderBottom: index < 2 ? '1px solid #f1f5f9' : 'none',
                          fontSize: '11px',
                          cursor: 'pointer',
                          transition: 'background-color 0.2s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.background = '#f1f5f9';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.background = 'transparent';
                        }}
                        onClick={() => setSelectedBlockingSession(bs)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                          <span style={{ fontWeight: '600', color: '#1e293b' }}>
                            SID {bs.blocker?.sid || bs.blocker_sid} → SID {bs.blocked?.sid || bs.blocked_sid}
                          </span>
                          <span style={{
                            color: (bs.wait_time_minutes || bs.blocker?.last_call_et / 60) > 10 ? '#dc2626' : '#f59e0b',
                            fontSize: '10px',
                            fontWeight: '600'
                          }}>
                            {Math.floor(bs.wait_time_minutes || bs.blocker?.last_call_et / 60 || 0)}min
                          </span>
                        </div>
                        <div style={{ color: '#64748b', fontSize: '10px' }}>
                          {bs.blocked?.username || bs.blocked_user} waiting for {bs.blocker?.username || bs.blocker_user}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{
                      padding: '16px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: '12px'
                    }}>
                      ✅ No blocking sessions detected
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div style={{ 
          background: '#f8fafc', 
          borderRadius: '8px', 
          border: '1px solid #e2e8f0', 
          padding: '12px',
          textAlign: 'center', 
          color: '#64748b', 
          fontSize: '13px',
          marginTop: '16px'
        }}>
          Last updated: {new Date().toLocaleTimeString()} | 
          Auto-refresh: {autoRefresh ? `Every ${refreshInterval/1000}s` : 'Disabled'}
        </div>
      </ContentSection>
    );
  };

// Advanced Query Lookup Content Component
const AdvancedQueryLookupContent = ({ connectedDatabase }) => {
  const [queryType, setQueryType] = useState('request_id');
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSearch = async () => {
    if (!inputValue.trim()) {
      setErrorMsg('Please enter a value to search');
      return;
    }

    if (!connectedDatabase) {
      setErrorMsg('Please connect to a database first');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    setResults([]);

    try {
      let endpoint = '';
      let payload = { database_id: connectedDatabase };

      if (queryType === 'request_id') {
        endpoint = '/api/monitoring/get-sid-from-request-id/';
        payload.request_id = inputValue;
      } else if (queryType === 'pid') {
        endpoint = '/api/monitoring/get-sid-from-pid/';
        payload.pid = inputValue;
      } else if (queryType === 'sid') {
        endpoint = '/api/monitoring/get-request-details-by-sid/';
        payload.sid = inputValue;
      }

      const { default: api } = await import('../services/api.js');
      const response = await api.post(endpoint, payload);

      if (Array.isArray(response.data) && response.data.length > 0) {
        setResults(response.data);
      } else {
        setErrorMsg('No results found');
      }
    } catch (err) {
      console.error('Query error:', err);
      setErrorMsg(err.response?.data?.error || err.message || 'An error occurred while fetching data');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      {/* Query Type Selection */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{
          display: 'block',
          marginBottom: '8px',
          color: '#374151',
          fontSize: '14px',
          fontWeight: '600'
        }}>
          Query Type
        </label>
        <select
          value={queryType}
          onChange={(e) => {
            setQueryType(e.target.value);
            setResults([]);
            setErrorMsg('');
          }}
          style={{
            width: '100%',
            padding: '10px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            fontSize: '14px',
            background: 'white',
            color: '#374151',
            cursor: 'pointer'
          }}
        >
          <option value="request_id">Get SID from Request ID</option>
          <option value="pid">Get SID from PID</option>
          <option value="sid">Get Request Details by SID</option>
        </select>
      </div>

      {/* Input Field */}
      <div style={{ marginBottom: '16px' }}>
        <label style={{
          display: 'block',
          marginBottom: '8px',
          color: '#374151',
          fontSize: '14px',
          fontWeight: '600'
        }}>
          {queryType === 'request_id' && 'Request ID'}
          {queryType === 'pid' && 'Process ID (PID)'}
          {queryType === 'sid' && 'Session ID (SID)'}
        </label>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={`Enter ${queryType === 'request_id' ? 'request ID' : queryType.toUpperCase()}...`}
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              handleSearch();
            }
          }}
          style={{
            width: '100%',
            padding: '10px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            fontSize: '14px',
            color: '#374151'
          }}
        />
      </div>

      {/* Search Button */}
      <button
        onClick={handleSearch}
        disabled={isLoading}
        style={{
          width: '100%',
          padding: '12px 24px',
          background: isLoading ? '#9ca3af' : 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
          color: 'white',
          border: 'none',
          borderRadius: '8px',
          fontSize: '14px',
          fontWeight: '600',
          cursor: isLoading ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          marginBottom: '16px'
        }}
      >
        {isLoading ? 'Searching...' : 'Search'}
      </button>

      {/* Error Message */}
      {errorMsg && (
        <div style={{
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          padding: '12px 16px',
          color: '#dc2626',
          fontSize: '14px',
          marginBottom: '16px'
        }}>
          {errorMsg}
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div style={{
          background: '#f9fafb',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          padding: '16px',
          maxHeight: '400px',
          overflowY: 'auto'
        }}>
          <h3 style={{
            margin: '0 0 12px 0',
            fontSize: '16px',
            fontWeight: '600',
            color: '#111827'
          }}>
            Results ({results.length})
          </h3>
          {results.map((result, index) => (
            <div
              key={index}
              style={{
                background: 'white',
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                padding: '12px',
                marginBottom: '8px'
              }}
            >
              {Object.entries(result).map(([key, value]) => (
                <div key={key} style={{ marginBottom: '4px' }}>
                  <strong style={{ color: '#8b5cf6', marginRight: '8px' }}>{key}:</strong>
                  <span style={{ color: '#374151' }}>{value || 'N/A'}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Create User Content Component
const CreateUserContent = ({ connectedDatabase, onClose }) => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    default_tablespace: '',
    temporary_tablespace: '',
    profile: '',
    account_status: 'UNLOCK'
  });
  const [privileges, setPrivileges] = useState([]);
  const [roles, setRoles] = useState([]);
  const [tablespaces, setTablespaces] = useState([]);
  const [tempTablespaces, setTempTablespaces] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Available privileges
  const availablePrivileges = [
    'CREATE SESSION', 'CREATE TABLE', 'CREATE VIEW', 'CREATE PROCEDURE',
    'CREATE SEQUENCE', 'CREATE TRIGGER', 'CREATE SYNONYM', 'CREATE ANY TABLE',
    'ALTER ANY TABLE', 'DROP ANY TABLE', 'SELECT ANY TABLE', 'INSERT ANY TABLE',
    'UPDATE ANY TABLE', 'DELETE ANY TABLE', 'EXECUTE ANY PROCEDURE',
    'GRANT ANY PRIVILEGE', 'GRANT ANY ROLE', 'MANAGE ANY QUEUE'
  ];

  // Available roles
  const availableRoles = [
    'CONNECT', 'RESOURCE', 'DBA', 'EXP_FULL_DATABASE', 'IMP_FULL_DATABASE',
    'SELECT_CATALOG_ROLE', 'EXECUTE_CATALOG_ROLE', 'DELETE_CATALOG_ROLE',
    'AQ_USER_ROLE', 'AQ_ADMINISTRATOR_ROLE', 'ALL'
  ];

  // Fetch dropdown data
  useEffect(() => {
    const fetchData = async () => {
      if (!connectedDatabase) {
        setErrorMsg('Please connect to a database first');
        setLoadingData(false);
        return;
      }

      try {
        const { default: api } = await import('../services/api.js');

        const [tablespacesRes, tempTablespacesRes, profilesRes] = await Promise.all([
          api.get(`/api/monitoring/tablespaces/?database_id=${connectedDatabase}`),
          api.get(`/api/monitoring/temporary-tablespaces/?database_id=${connectedDatabase}`),
          api.get(`/api/monitoring/profiles/?database_id=${connectedDatabase}`)
        ]);

        setTablespaces(tablespacesRes.data.tablespaces || []);
        setTempTablespaces(tempTablespacesRes.data.tablespaces || []);
        setProfiles(profilesRes.data.profiles || []);

        // Set default values
        if (tablespacesRes.data.tablespaces?.length > 0) {
          setFormData(prev => ({ ...prev, default_tablespace: tablespacesRes.data.tablespaces[0] }));
        }
        if (tempTablespacesRes.data.tablespaces?.length > 0) {
          setFormData(prev => ({ ...prev, temporary_tablespace: tempTablespacesRes.data.tablespaces[0] }));
        }
        if (profilesRes.data.profiles?.length > 0) {
          setFormData(prev => ({ ...prev, profile: profilesRes.data.profiles[0] }));
        }

        setLoadingData(false);
      } catch (err) {
        console.error('Error fetching data:', err);
        setErrorMsg(err.response?.data?.error || 'Failed to load form data');
        setLoadingData(false);
      }
    };

    fetchData();
  }, [connectedDatabase]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePrivilegeToggle = (privilege) => {
    setPrivileges(prev =>
      prev.includes(privilege)
        ? prev.filter(p => p !== privilege)
        : [...prev, privilege]
    );
  };

  const handleRoleToggle = (role) => {
    setRoles(prev =>
      prev.includes(role)
        ? prev.filter(r => r !== role)
        : [...prev, role]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.username || !formData.password) {
      setErrorMsg('Username and password are required');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const { default: api } = await import('../services/api.js');

      const payload = {
        ...formData,
        database_id: connectedDatabase,
        privileges,
        roles
      };

      const response = await api.post('/api/monitoring/create-user/', payload);

      setSuccessMsg(response.data.message || 'User created successfully!');

      // Reset form
      setTimeout(() => {
        onClose();
      }, 2000);

    } catch (err) {
      console.error('Create user error:', err);
      setErrorMsg(err.response?.data?.error || 'Failed to create user');
    } finally {
      setIsLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '60px 20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '16px'
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '3px solid #e5e7eb',
          borderTop: '3px solid #10b981',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <div style={{ color: '#6b7280', fontSize: '14px' }}>Loading form data...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '4px' }}>
      <form onSubmit={handleSubmit}>
        {/* Section: Basic Information */}
        <div style={{
          background: 'linear-gradient(to right, #f9fafb, #ffffff)',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '24px',
          border: '1px solid #e5e7eb'
        }}>
          <h3 style={{
            margin: '0 0 20px 0',
            fontSize: '15px',
            fontWeight: '600',
            color: '#111827',
            letterSpacing: '-0.01em',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <div style={{
              width: '4px',
              height: '16px',
              background: 'linear-gradient(180deg, #10b981, #059669)',
              borderRadius: '2px'
            }} />
            Basic Information
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Username */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '6px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Username <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                required
                placeholder="Enter username"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  transition: 'all 0.2s',
                  outline: 'none',
                  background: 'white'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#10b981';
                  e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              />
            </div>

            {/* Password */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '6px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Password <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
                placeholder="Enter password"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  transition: 'all 0.2s',
                  outline: 'none',
                  background: 'white'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#10b981';
                  e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              />
            </div>
          </div>
        </div>

        {/* Section: Tablespace Configuration */}
        <div style={{
          background: 'linear-gradient(to right, #f9fafb, #ffffff)',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '24px',
          border: '1px solid #e5e7eb'
        }}>
          <h3 style={{
            margin: '0 0 20px 0',
            fontSize: '15px',
            fontWeight: '600',
            color: '#111827',
            letterSpacing: '-0.01em',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <div style={{
              width: '4px',
              height: '16px',
              background: 'linear-gradient(180deg, #10b981, #059669)',
              borderRadius: '2px'
            }} />
            Tablespace Configuration
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            {/* Default Tablespace */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '6px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Default Tablespace
              </label>
              <select
                name="default_tablespace"
                value={formData.default_tablespace}
                onChange={handleInputChange}
                required
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'white',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#10b981';
                  e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              >
                {tablespaces.map(ts => (
                  <option key={ts} value={ts}>{ts}</option>
                ))}
              </select>
            </div>

            {/* Temporary Tablespace */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '6px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Temporary Tablespace
              </label>
              <select
                name="temporary_tablespace"
                value={formData.temporary_tablespace}
                onChange={handleInputChange}
                required
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'white',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#10b981';
                  e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              >
                {tempTablespaces.map(ts => (
                  <option key={ts} value={ts}>{ts}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Profile */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '6px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Profile
              </label>
              <select
                name="profile"
                value={formData.profile}
                onChange={handleInputChange}
                required
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'white',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#10b981';
                  e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              >
                {profiles.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {/* Account Status */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '6px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Account Status
              </label>
              <select
                name="account_status"
                value={formData.account_status}
                onChange={handleInputChange}
                required
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'white',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#10b981';
                  e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb';
                  e.target.style.boxShadow = 'none';
                }}
              >
                <option value="UNLOCK">Unlocked</option>
                <option value="LOCK">Locked</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section: Permissions */}
        <div style={{
          background: 'linear-gradient(to right, #f9fafb, #ffffff)',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '24px',
          border: '1px solid #e5e7eb'
        }}>
          <h3 style={{
            margin: '0 0 16px 0',
            fontSize: '15px',
            fontWeight: '600',
            color: '#111827',
            letterSpacing: '-0.01em',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <div style={{
              width: '4px',
              height: '16px',
              background: 'linear-gradient(180deg, #10b981, #059669)',
              borderRadius: '2px'
            }} />
            Permissions
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            {/* Privileges */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '10px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Privileges ({privileges.length} selected)
              </label>
              <div style={{
                maxHeight: '200px',
                overflowY: 'auto',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                padding: '12px',
                background: 'white'
              }}>
                {availablePrivileges.map(priv => (
                  <label
                    key={priv}
                    htmlFor={`priv_${priv}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '8px',
                      marginBottom: '4px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: privileges.includes(priv) ? '#f0fdf4' : 'transparent'
                    }}
                    onMouseEnter={(e) => {
                      if (!privileges.includes(priv)) {
                        e.currentTarget.style.background = '#f9fafb';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!privileges.includes(priv)) {
                        e.currentTarget.style.background = 'transparent';
                      }
                    }}
                  >
                    <input
                      type="checkbox"
                      id={`priv_${priv}`}
                      checked={privileges.includes(priv)}
                      onChange={() => handlePrivilegeToggle(priv)}
                      style={{
                        marginRight: '10px',
                        width: '16px',
                        height: '16px',
                        cursor: 'pointer',
                        accentColor: '#10b981'
                      }}
                    />
                    <span style={{
                      fontSize: '13px',
                      color: privileges.includes(priv) ? '#059669' : '#374151',
                      fontWeight: privileges.includes(priv) ? '500' : '400'
                    }}>
                      {priv}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Roles */}
            <div>
              <label style={{
                display: 'block',
                marginBottom: '10px',
                color: '#374151',
                fontSize: '13px',
                fontWeight: '500',
                letterSpacing: '-0.01em'
              }}>
                Roles ({roles.length} selected)
              </label>
              <div style={{
                maxHeight: '200px',
                overflowY: 'auto',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                padding: '12px',
                background: 'white'
              }}>
                {availableRoles.map(role => (
                  <label
                    key={role}
                    htmlFor={`role_${role}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '8px',
                      marginBottom: '4px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: roles.includes(role) ? '#f0fdf4' : 'transparent'
                    }}
                    onMouseEnter={(e) => {
                      if (!roles.includes(role)) {
                        e.currentTarget.style.background = '#f9fafb';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!roles.includes(role)) {
                        e.currentTarget.style.background = 'transparent';
                      }
                    }}
                  >
                    <input
                      type="checkbox"
                      id={`role_${role}`}
                      checked={roles.includes(role)}
                      onChange={() => handleRoleToggle(role)}
                      style={{
                        marginRight: '10px',
                        width: '16px',
                        height: '16px',
                        cursor: 'pointer',
                        accentColor: '#10b981'
                      }}
                    />
                    <span style={{
                      fontSize: '13px',
                      color: roles.includes(role) ? '#059669' : '#374151',
                      fontWeight: roles.includes(role) ? '500' : '400'
                    }}>
                      {role}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {errorMsg && (
          <div style={{
            background: 'linear-gradient(135deg, #fef2f2, #fff)',
            border: '1px solid #fecaca',
            borderRadius: '10px',
            padding: '14px 16px',
            color: '#dc2626',
            fontSize: '13px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            <div style={{
              width: '20px',
              height: '20px',
              background: '#fee2e2',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              ⚠
            </div>
            {errorMsg}
          </div>
        )}

        {/* Success Message */}
        {successMsg && (
          <div style={{
            background: 'linear-gradient(135deg, #f0fdf4, #fff)',
            border: '1px solid #bbf7d0',
            borderRadius: '10px',
            padding: '14px 16px',
            color: '#16a34a',
            fontSize: '13px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            <div style={{
              width: '20px',
              height: '20px',
              background: '#dcfce7',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              ✓
            </div>
            {successMsg}
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          style={{
            width: '100%',
            padding: '14px 24px',
            background: isLoading ? '#d1d5db' : 'linear-gradient(135deg, #10b981, #059669)',
            color: 'white',
            border: 'none',
            borderRadius: '10px',
            fontSize: '14px',
            fontWeight: '600',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s',
            letterSpacing: '-0.01em',
            boxShadow: isLoading ? 'none' : '0 4px 12px rgba(16, 185, 129, 0.2)'
          }}
          onMouseEnter={(e) => {
            if (!isLoading) {
              e.target.style.transform = 'translateY(-1px)';
              e.target.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.3)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isLoading) {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.2)';
            }
          }}
        >
          {isLoading ? 'Creating User...' : 'Create User'}
        </button>
      </form>
    </div>
  );
};

const DBADashboard = ({ user }) => {
    const [databases, setDatabases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [connectedDatabase, setConnectedDatabase] = useState(() => {
        // Initialize from localStorage if available
        const savedConnection = localStorage.getItem('connectedDatabase');
        return savedConnection ? parseInt(savedConnection) : null;
    });
    const [connectingDatabase, setConnectingDatabase] = useState(null);
    const [connectionTimestamps, setConnectionTimestamps] = useState(() => {
        // Initialize connection timestamps from localStorage
        const savedTimestamps = localStorage.getItem('connectionTimestamps');
        if (savedTimestamps) {
            try {
                const parsed = JSON.parse(savedTimestamps);
                // Convert array back to Map and parse dates
                return new Map(parsed.map(([key, value]) => [key, new Date(value)]));
            } catch (e) {
                console.warn('Failed to parse connection timestamps from localStorage');
                return new Map();
            }
        }
        return new Map();
    });
    const [searchTerm, setSearchTerm] = useState('');
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('home');
    const [logFileTab, setLogFileTab] = useState('logs');

    // LOG&File Modal States - Independent from Developer dashboard
    const [showAlertLogsModal, setShowAlertLogsModal] = useState(false);
    const [alertLogsLines, setAlertLogsLines] = useState('100');
    const [alertLogsLoading, setAlertLogsLoading] = useState(false);
    const [alertLogsContent, setAlertLogsContent] = useState('');
    const [showAlertLogsResults, setShowAlertLogsResults] = useState(false);
    const [alertLogsAnalysis, setAlertLogsAnalysis] = useState('');
    const [showAnalysis, setShowAnalysis] = useState(false);
    const [analyzingLogs, setAnalyzingLogs] = useState(false);

    // Log Files Modal States
    const [showLogFileModal, setShowLogFileModal] = useState(false);
    const [requestId, setRequestId] = useState('');

    const [logFileLoading, setLogFileLoading] = useState(false);
    const [logFileProgress, setLogFileProgress] = useState('');

    // Output Files Modal States
    const [showOutputFileModal, setShowOutputFileModal] = useState(false);
    const [outputRequestId, setOutputRequestId] = useState('');
    const [outputFileLoading, setOutputFileLoading] = useState(false);
    const [outputFileProgress, setOutputFileProgress] = useState('');

    // LDT Files Modal States
    const [showLdtModal, setShowLdtModal] = useState(false);
    const [showLdtFormModal, setShowLdtFormModal] = useState(false);
    const [fndloadTypes, setFndloadTypes] = useState([]);
    const [selectedFndloadType, setSelectedFndloadType] = useState('');
    const [ldtInputs, setLdtInputs] = useState({});
    const [ldtLoading, setLdtLoading] = useState(false);
    const [ldtProgress, setLdtProgress] = useState('');
    const [ldtError, setLdtError] = useState(null);

    // Package Modal State
    const [showPackageModal, setShowPackageModal] = useState(false);
    const [showViewsModal, setShowViewsModal] = useState(false);
    const [showModuleExportModal, setShowModuleExportModal] = useState(false);
    const [showInactiveSessionModal, setShowInactiveSessionModal] = useState(false);

    // Blocking Sessions State
    const [blockingSessions, setBlockingSessions] = useState([]);
    const [blockingLoading, setBlockingLoading] = useState(false);
    const [blockingError, setBlockingError] = useState(null);
    const [selectedBlockingSession, setSelectedBlockingSession] = useState(null);
    
    // Client Updates State
    const [showClientUpdatesModal, setShowClientUpdatesModal] = useState(false);
    const [clientUpdates, setClientUpdates] = useState([]);
    const [newUpdate, setNewUpdate] = useState({
      clientName: '',
      instanceName: '',
      type: 'info',
      message: ''
    });
    const [sendingUpdate, setSendingUpdate] = useState(false);
    const [clients, setClients] = useState([]);
    const [loadingClients, setLoadingClients] = useState(false);

    // Requests State
    const [showRequestsModal, setShowRequestsModal] = useState(false);
    const [showBounceRequestsModal, setShowBounceRequestsModal] = useState(false);
    const [requests, setRequests] = useState([]);
    const [loadingRequests, setLoadingRequests] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [dismissingRequestId, setDismissingRequestId] = useState(null);

    const [showActionModal, setShowActionModal] = useState(false);
    const [showManualBounceModal, setShowManualBounceModal] = useState(false);
    const [manualBounceStep, setManualBounceStep] = useState(''); // 'stopped' or 'started'
    const [checkingProcesses, setCheckingProcesses] = useState(false);
    const [processCheckResult, setProcessCheckResult] = useState(null);
    const [killingProcesses, setKillingProcesses] = useState(false);
    const [processCheckMinimized, setProcessCheckMinimized] = useState(false);
    const [actionType, setActionType] = useState('');
    const [actionNotes, setActionNotes] = useState('');
    const [processingAction, setProcessingAction] = useState(false);
    const [bounceProgress, setBounceProgress] = useState(null);
    const [progressInterval, setProgressInterval] = useState(null);

    // Separate responsibility and bounce requests
    const responsibilityRequests = requests.filter(req => req.request_type === 'database_access');
    const bounceRequests = requests.filter(req => req.request_type !== 'database_access');

    // Concurrent Programs State
    const [showConcurrentProgramsModal, setShowConcurrentProgramsModal] = useState(false);
    const [concurrentPrograms, setConcurrentPrograms] = useState([]);
    const [loadingConcurrentPrograms, setLoadingConcurrentPrograms] = useState(false);
    const [concurrentProgramsError, setConcurrentProgramsError] = useState(null);

    // Advanced Query Lookup State
    const [showAdvancedQueryModal, setShowAdvancedQueryModal] = useState(false);

    // Create User State
    const [showCreateUserModal, setShowCreateUserModal] = useState(false);

    // Save connected database to localStorage whenever it changes
    useEffect(() => {
        if (connectedDatabase !== null) {
            localStorage.setItem('connectedDatabase', connectedDatabase.toString());
        } else {
            localStorage.removeItem('connectedDatabase');
        }
    }, [connectedDatabase]);

    // Save connection timestamps to localStorage whenever they change
    useEffect(() => {
        if (connectionTimestamps.size > 0) {
            // Convert Map to array for JSON serialization
            const timestampsArray = Array.from(connectionTimestamps.entries());
            localStorage.setItem('connectionTimestamps', JSON.stringify(timestampsArray));
        } else {
            localStorage.removeItem('connectionTimestamps');
        }
    }, [connectionTimestamps]);

    // Fetch blocking sessions when database connection changes
    useEffect(() => {
        if (connectedDatabase) {
            fetchBlockingSessions();
        } else {
            setBlockingSessions([]);
            setBlockingError(null);
        }
    }, [connectedDatabase]);

    useEffect(() => {
      fetchUserDatabases();
      fetchRegisteredClients();
      fetchClientUpdates();
      fetchRequests();
    }, []);

    // Validate saved connection after databases are loaded
    useEffect(() => {
        if (connectedDatabase && databases.length > 0) {
            // Check if the connected database still exists in the user's database list
            const dbExists = databases.some(db => db.id === connectedDatabase);
            if (!dbExists) {
                console.log('Saved connected database no longer exists in user list, clearing connection');
                setConnectedDatabase(null);
                localStorage.removeItem('connectedDatabase');
            }
        }
    }, [connectedDatabase, databases]);

    const fetchClientUpdates = async () => {
      try {
        const response = await api.get('/api/auth/dba/updates/');
        if (response.data.success) {
          setClientUpdates(response.data.updates);
          console.log('Loaded DBA updates from API:', response.data.updates);
        }
      } catch (err) {
        console.error('Failed to load updates:', err);
        // Don't show error to user for this background fetch
        setClientUpdates([]);
      }
    };

    // Fetch blocking sessions for DBA - shows ALL blocking sessions (not user-filtered)
    const fetchBlockingSessions = async () => {
      if (!connectedDatabase) {
        setBlockingSessions([]);
        return;
      }

      try {
        setBlockingLoading(true);
        setBlockingError(null);

        console.log('🔍 Fetching blocking sessions for database ID:', connectedDatabase);

        // Try the main endpoint first with longer timeout
        let response;
        try {
          response = await api.get(`/api/auth/monitoring/blocking-sessions/?database_id=${connectedDatabase}`, {
            timeout: 30000  // Increased to 30 seconds
          });
          console.log('✅ Blocking sessions API response:', response.data);
        } catch (apiError) {
          console.warn('❌ Main blocking sessions endpoint failed:', apiError.message);

          // Try alternative endpoint with path parameter
          try {
            response = await api.get(`/api/auth/monitoring/blocking-sessions/${connectedDatabase}/`, {
              timeout: 30000
            });
            console.log('✅ Alternative blocking sessions API response:', response.data);
          } catch (altError) {
            console.error('❌ Alternative endpoint also failed:', altError.message);
            throw new Error(`Both endpoints failed. Main: ${apiError.message}, Alt: ${altError.message}`);
          }
        }

        if (response.data.success) {
          // For DBA, we want ALL blocking sessions, not just user-related ones
          const allBlockingSessions = response.data.all_blocking_sessions_debug ||
                                     response.data.blocking_sessions ||
                                     [];
          setBlockingSessions(allBlockingSessions);

          console.log('🔍 DBA Blocking Sessions Debug Info:');
          console.log('Total blocking sessions in DB:', response.data.total_blocking_sessions);
          console.log('All blocking sessions:', allBlockingSessions);
          console.log('DBA seeing all sessions (not filtered by user)');
        } else {
          throw new Error(response.data.error || 'API returned success=false');
        }
      } catch (err) {
        console.error('❌ Error fetching DBA blocking sessions:', err);

        // Try to use data from the monitoring dashboard as fallback
        console.log('🔄 Attempting to use monitoring data fallback...');
        const monitoringElement = document.querySelector('[data-monitoring-data]');
        if (monitoringElement) {
          try {
            const monitoringData = JSON.parse(monitoringElement.dataset.monitoringData);
            if (monitoringData?.blocking_sessions?.data) {
              console.log('✅ Using fallback data from monitoring dashboard');
              setBlockingSessions(monitoringData.blocking_sessions.data);
              setBlockingError(null);
              return;
            }
          } catch (parseErr) {
            console.warn('❌ Could not parse fallback monitoring data:', parseErr);
          }
        }

        let errorMessage = 'Failed to fetch blocking sessions';

        if (err.message.includes('timeout')) {
          errorMessage = 'Request timed out - database may be slow or unreachable';
        } else if (err.message.includes('Network Error')) {
          errorMessage = 'Network error - check if backend server is running';
        } else if (err.message.includes('404')) {
          errorMessage = 'Endpoint not found - check backend configuration';
        } else if (err.message) {
          errorMessage = err.message;
        }

        setBlockingError(errorMessage);
        setBlockingSessions([]);
      } finally {
        setBlockingLoading(false);
      }
    };

    const fetchRequests = async () => {
      try {
        setLoadingRequests(true);
        const response = await api.get('/api/auth/requests/');
        if (response.data.success) {
          setRequests(response.data.requests);
          console.log('Loaded requests from API:', response.data.requests);
        }
      } catch (err) {
        console.error('Failed to load requests:', err);
        // Don't show error to user for this background fetch
        setRequests([]);
      } finally {
        setLoadingRequests(false);
      }
    };

    const handleRequestAction = (request, action) => {
      setSelectedRequest(request);
      setActionType(action);
      setActionNotes('');

      // Check if this is a bounce request (concurrent_manager, application, database, listener)
      const isBounceRequest = ['concurrent_manager', 'application', 'database', 'listener'].includes(request.request_type);

      // If it's a bounce request and action is accept OR complete (which means continuing the bounce)
      if (isBounceRequest && (action === 'accept' || action === 'complete')) {
        // Show manual bounce modal for bounce requests
        // Don't reset manualBounceStep - preserve the state if reopening the same request
        if (!selectedRequest || selectedRequest.id !== request.id) {
          // Only reset if it's a different request
          setManualBounceStep('');
          setProcessCheckResult(null);
        }
        // If the request is in_progress (service stopped), set the state to 'stopped'
        if (request.status === 'in_progress' && action === 'complete') {
          setManualBounceStep('stopped');
        }
        setShowManualBounceModal(true);
      } else {
        // Show regular action modal for non-bounce requests (like reject, or database_access)
        setShowActionModal(true);
      }
    };

    const handleDismissRequest = async (requestId, event, requestStatus) => {
      console.log('🗑️ handleDismissRequest called with requestId:', requestId, 'status:', requestStatus);

      // Prevent event bubbling
      if (event) {
        event.stopPropagation();
        event.preventDefault();
      }

      // Check if request is completed or rejected
      if (requestStatus !== 'completed' && requestStatus !== 'rejected') {
        console.log('⚠️ Cannot dismiss incomplete request');
        setError('Request incomplete. Only completed or rejected requests can be dismissed.');
        return;
      }

      // Prevent multiple dismissals
      if (dismissingRequestId) {
        console.log('⏳ Already dismissing a request, skipping...');
        return;
      }

      try {
        setDismissingRequestId(requestId);
        console.log('📤 Sending dismiss request to API...');

        const response = await api.post(`/api/auth/requests/${requestId}/action/`, {
          action: 'dismiss'
        });

        console.log('📥 Dismiss response:', response.data);

        if (response.data.success) {
          // Remove the dismissed request from the local state
          console.log('✅ Removing request from state, ID:', requestId);
          setRequests(prev => {
            const filtered = prev.filter(request => request.id !== requestId);
            console.log('📊 Requests before:', prev.length, 'after:', filtered.length);
            return filtered;
          });
          setSuccess('Request dismissed successfully');
          console.log('✅ Request dismissed successfully');
        } else {
          console.error('❌ API returned success=false:', response.data.error);
          setError('Failed to dismiss request: ' + response.data.error);
        }
      } catch (err) {
        console.error('❌ Failed to dismiss request:', err);
        console.error('Error details:', {
          message: err.message,
          response: err.response?.data,
          status: err.response?.status
        });
        const errorMessage = err.response?.data?.error || err.message || 'Failed to dismiss request. Please try again.';
        setError(errorMessage);
      } finally {
        setDismissingRequestId(null);
      }
    };

    const executeManualBounceAction = async (bounceAction) => {
      // bounceAction: For database: 'stop_app', 'stop_db', 'start_db', 'start_app'
      //               For others: 'stop' or 'start'
      if (!selectedRequest) return;

      try {
        setProcessingAction(true);
        setBounceProgress(null);

        // Import API
        const { apiLongRunning } = await import('../services/api.js');
        const api = (await import('../services/api.js')).default;

        // Start polling for progress
        const interval = setInterval(async () => {
          try {
            const progressResponse = await api.get(`/api/auth/requests/${selectedRequest.id}/bounce-progress/`);
            if (progressResponse.data.success) {
              if (progressResponse.data.progress) {
                setBounceProgress(progressResponse.data.progress);
              } else {
                // Progress is null - operation completed
                setBounceProgress(null);
                clearInterval(interval);
                setProgressInterval(null);
              }
            }
          } catch (error) {
            console.error('Error fetching bounce progress:', error);
          }
        }, 1000); // Poll every 1 second
        setProgressInterval(interval);

        // Execute the bounce action
        const response = await apiLongRunning.post(`/api/auth/requests/${selectedRequest.id}/action/`, {
          action: 'accept',
          bounce_action: bounceAction,
          notes: actionNotes
        });

        // Stop polling
        if (progressInterval) {
          clearInterval(progressInterval);
          setProgressInterval(null);
        }

        if (response.data.success) {
          // Update the request in the local state
          setRequests(prev => prev.map(req =>
            req.id === selectedRequest.id
              ? { ...req, ...response.data.request }
              : req
          ));

          // Update the step status based on bounce action
          if (bounceAction === 'stop_app') {
            setManualBounceStep('app_stopped');
            setSuccess(`✅ EBS Application stopped successfully!`);
          } else if (bounceAction === 'stop_db') {
            setManualBounceStep('db_stopped');
            setSuccess(`✅ Oracle Database stopped successfully!`);
          } else if (bounceAction === 'start_db') {
            setManualBounceStep('db_started');
            setSuccess(`✅ Oracle Database started successfully!`);
          } else if (bounceAction === 'start_app') {
            setManualBounceStep('started');
            setSuccess(`✅ EBS Application started successfully! Database bounce completed!`);

            // Close modal after final step completes and clear all state
            setTimeout(() => {
              setShowManualBounceModal(false);
              setShowBounceRequestsModal(false);
              setSelectedRequest(null);
              setActionType('');
              setActionNotes('');
              setBounceProgress(null);
              setManualBounceStep(''); // Clear state after successful completion
              setProcessCheckResult(null); // Clear process check results
              setActiveTab('home');
            }, 2000);
          } else if (bounceAction === 'stop') {
            // For non-database services
            setManualBounceStep('stopped');
            setSuccess(`✅ ${getServiceName(selectedRequest.request_type)} stopped successfully!`);
          } else if (bounceAction === 'start') {
            // For non-database services
            setManualBounceStep('started');
            setSuccess(`✅ ${getServiceName(selectedRequest.request_type)} started successfully!`);

            // Close modal after start completes and clear all state
            setTimeout(() => {
              setShowManualBounceModal(false);
              setShowBounceRequestsModal(false);
              setSelectedRequest(null);
              setActionType('');
              setActionNotes('');
              setBounceProgress(null);
              setManualBounceStep(''); // Clear state after successful completion
              setProcessCheckResult(null); // Clear process check results
              setActiveTab('home');
            }, 2000);
          }

          // Auto-clear success message after 5 seconds
          setTimeout(() => setSuccess(null), 5000);
        } else {
          setError(response.data.error || `Failed to ${bounceAction.replace('_', ' ')} service`);
        }
      } catch (err) {
        console.error('Error processing manual bounce action:', err);
        setError(err.response?.data?.error || `Failed to ${bounceAction.replace('_', ' ')} service`);
        // Stop polling on error
        if (progressInterval) {
          clearInterval(progressInterval);
          setProgressInterval(null);
        }
      } finally {
        setProcessingAction(false);
      }
    };

    const getServiceName = (requestType) => {
      const serviceNames = {
        'concurrent_manager': 'Concurrent Manager',
        'application': 'EBS Application',
        'database': 'Oracle Database',
        'listener': 'Oracle Listener'
      };
      return serviceNames[requestType] || 'Service';
    };

    const checkPendingProcesses = async () => {
      if (!selectedRequest) return;

      try {
        setCheckingProcesses(true);
        setProcessCheckResult(null);
        setProcessCheckMinimized(false); // Expand when checking again

        const { apiLongRunning } = await import('../services/api.js');

        const response = await apiLongRunning.post(`/api/auth/requests/${selectedRequest.id}/check-processes/`, {
          request_type: selectedRequest.request_type
        });

        if (response.data.success) {
          setProcessCheckResult({
            processes: response.data.processes || [],
            count: response.data.count || 0,
            output: response.data.output || '',
            timestamp: new Date().toLocaleTimeString()
          });
        } else {
          setError(response.data.error || 'Failed to check processes');
        }
      } catch (err) {
        console.error('Error checking processes:', err);
        setError(err.response?.data?.error || 'Failed to check processes');
      } finally {
        setCheckingProcesses(false);
      }
    };

    const forceKillProcesses = async () => {
      if (!selectedRequest) return;

      // Confirm before force killing
      const confirmed = window.confirm(
        '⚠️ WARNING: This will forcefully kill all EBS/CM processes.\n\n' +
        'This action:\n' +
        '• Uses kill -9 (SIGKILL)\n' +
        '• Cannot be undone\n' +
        '• May cause data corruption if transactions are in progress\n\n' +
        'Are you sure you want to proceed?'
      );

      if (!confirmed) return;

      try {
        setKillingProcesses(true);

        const { apiLongRunning } = await import('../services/api.js');

        const response = await apiLongRunning.post(`/api/auth/requests/${selectedRequest.id}/force-kill/`);

        if (response.data.success) {
          setSuccess('✅ Force kill executed successfully!');

          // Update process check result to show output
          setProcessCheckResult(prev => ({
            ...prev,
            output: (prev?.output || '') + '\n\n=== FORCE KILL OUTPUT ===\n' + response.data.output,
            count: 0, // Assume all killed
            timestamp: new Date().toLocaleTimeString()
          }));

          // Auto-recheck processes after 3 seconds
          setTimeout(() => {
            checkPendingProcesses();
          }, 3000);

          // Auto-clear success message after 5 seconds
          setTimeout(() => setSuccess(null), 5000);
        } else {
          setError(response.data.error || 'Failed to force kill processes');
        }
      } catch (err) {
        console.error('Error force killing processes:', err);
        setError(err.response?.data?.error || 'Failed to force kill processes');
      } finally {
        setKillingProcesses(false);
      }
    };

    const executeRequestAction = async () => {
      if (!selectedRequest || !actionType) return;

      try {
        setProcessingAction(true);
        setBounceProgress(null);

        // Check if this is a bounce request (not database_access)
        const isBounceRequest = selectedRequest.request_type !== 'database_access' && actionType === 'accept';

        // Start polling for progress if it's a bounce request
        if (isBounceRequest) {
          const api = (await import('../services/api.js')).default;
          const interval = setInterval(async () => {
            try {
              const progressResponse = await api.get(`/api/auth/requests/${selectedRequest.id}/bounce-progress/`);
              if (progressResponse.data.success) {
                if (progressResponse.data.progress) {
                  setBounceProgress(progressResponse.data.progress);
                } else {
                  // Progress is null - operation completed, clear state and stop polling
                  setBounceProgress(null);
                  clearInterval(interval);
                  setProgressInterval(null);
                }
              }
            } catch (error) {
              console.error('Error fetching bounce progress:', error);
            }
          }, 1000); // Poll every 1 second
          setProgressInterval(interval);
        }

        // Use apiLongRunning for responsibility assignment and other long-running operations
        // Import dynamically to avoid affecting other parts of the code
        const { apiLongRunning } = await import('../services/api.js');

        const response = await apiLongRunning.post(`/api/auth/requests/${selectedRequest.id}/action/`, {
          action: actionType,
          notes: actionNotes
        });

        // Stop polling
        if (progressInterval) {
          clearInterval(progressInterval);
          setProgressInterval(null);
        }

        if (response.data.success) {
          // Update the request in the local state
          setRequests(prev => prev.map(req =>
            req.id === selectedRequest.id
              ? { ...req, ...response.data.request }
              : req
          ));

          // Show success notification for bounce operations
          if (isBounceRequest) {
            const serviceNames = {
              'concurrent_manager': 'Concurrent Manager',
              'application': 'EBS Application',
              'database': 'Oracle Database',
              'listener': 'Oracle Listener'
            };
            const serviceName = serviceNames[selectedRequest.request_type] || 'Service';
            setSuccess(`✅ ${serviceName} bounce completed successfully!`);

            // Auto-clear success message after 8 seconds
            setTimeout(() => setSuccess(null), 8000);
          } else {
            setSuccess(response.data.message || `Request ${actionType}ed successfully`);
            setTimeout(() => setSuccess(null), 5000);
          }

          // Close all modals and clear state
          setShowActionModal(false);
          setShowBounceRequestsModal(false);  // Close Bounce Requests modal
          setSelectedRequest(null);
          setActionType('');
          setActionNotes('');
          setBounceProgress(null);

          // Switch to home tab to show the success notification
          setActiveTab('home');
        } else {
          setError(response.data.error || `Failed to ${actionType} request`);
        }
      } catch (err) {
        console.error('Error processing request action:', err);
        setError(err.response?.data?.error || `Failed to ${actionType} request`);
        // Stop polling on error
        if (progressInterval) {
          clearInterval(progressInterval);
          setProgressInterval(null);
        }
      } finally {
        setProcessingAction(false);
      }
    };

    useEffect(() => {
      const handleClickOutside = (event) => {
        if (!event.target.closest('.user-menu-container')) {
          setUserMenuOpen(false);
        }
      };

      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    // Auto-dismiss success messages after 3 seconds
    useEffect(() => {
      if (success) {
        const timer = setTimeout(() => {
          setSuccess(null);
        }, 3000);

        return () => clearTimeout(timer);
      }
    }, [success]);

    // Auto-dismiss error messages after 5 seconds
    useEffect(() => {
      if (error) {
        const timer = setTimeout(() => {
          setError(null);
        }, 5000);

        return () => clearTimeout(timer);
      }
    }, [error]);

    const fetchUserDatabases = async () => {
      try {
        setLoading(true);
        setError(null);
        const api = (await import('../services/api.js')).default;
        const response = await api.get('/api/auth/user/databases/');

        setDatabases(response.data.databases);
        console.log('User databases loaded:', response.data);
      } catch (err) {
        console.error('Error fetching databases:', err);
        setError('Failed to load databases. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    const handleConnect = async (database) => {
      try {
        // If there's already a connected database, ask for confirmation
        if (connectedDatabase && connectedDatabase !== database.id) {
          const currentDb = databases.find(db => db.id === connectedDatabase);
          const confirmed = window.confirm(
            `You are currently connected to "${currentDb?.db_name}". 
            
Connecting to "${database.db_name}" will automatically disconnect from the current database.
            
Do you want to continue?`
          );
          
          if (!confirmed) {
            return; // User cancelled the connection
          }
        }

        setConnectingDatabase(database.id);
        setError(null);
        setSuccess(null);

        // If there's already a connected database, disconnect it first
        if (connectedDatabase) {
          console.log(`Disconnecting from previous database (ID: ${connectedDatabase}) before connecting to ${database.db_name}`);
          // Call disconnect API for previous connection if needed
          await handleDisconnectAPI(connectedDatabase);
        }

        const api = (await import('../services/api.js')).default;
        const response = await api.post('/api/auth/database/connect/', {
          database_id: database.id
        });

        if (response.data.success) {
          setConnectedDatabase(database.id);
          setConnectionTimestamps(prev => new Map([...prev, [database.id, new Date()]]));
          setSuccess(`Successfully connected to ${database.db_name}`);
          console.log('Database connection successful:', response.data.database_info);
        } else {
          setError('Connection failed: ' + response.data.error);
        }
      } catch (err) {
        console.error('Connection error:', err);
        const errorMessage = err.response?.data?.error || err.message || 'Connection failed';
        setError('Connection failed: ' + errorMessage);
      } finally {
        setConnectingDatabase(null);
      }
    };

    const handleDisconnectAPI = async (databaseId) => {
      try {
        // Call backend API to disconnect if needed
        // const api = (await import('../services/api.js')).default;
        // await api.post('/api/auth/database/disconnect/', { database_id: databaseId });
        console.log(`API disconnect called for database ID: ${databaseId}`);
      } catch (err) {
        console.error('Disconnect API error:', err);
      }
    };

    const handleDisconnect = async (database) => {
      try {
        await handleDisconnectAPI(database.id);
        setConnectedDatabase(null);
        // Keep the timestamp history, just clear the active connection
        setSuccess(`Disconnected from ${database.db_name}`);
      } catch (err) {
        console.error('Disconnect error:', err);
        setError('Failed to disconnect');
      }
    };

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

    // Fetch registered clients and their databases
    const fetchRegisteredClients = async () => {
      try {
        setLoadingClients(true);
        
        // Get all registered databases - try different endpoints
        let response;
        try {
          // Try the admin endpoint first
          response = await api.get('/api/auth/admin/databases/');
        } catch (adminError) {
          console.log('Admin endpoint failed, trying user endpoint');
          // Fallback to user databases endpoint
          response = await api.get('/api/auth/user/databases/');
        }
        
        if (response.data && response.data.databases) {
          // Group databases by client_name and extract unique instances
          const clientsMap = {};
          
          response.data.databases.forEach(db => {
            const clientName = db.client_name || 'Default Client';
            const instanceName = db.db_name; // Using db_name as instance name
            
            if (!clientsMap[clientName]) {
              clientsMap[clientName] = {
                name: clientName,
                instances: []
              };
            }
            
            // Add instance if not already present and not empty
            if (instanceName && !clientsMap[clientName].instances.includes(instanceName)) {
              clientsMap[clientName].instances.push(instanceName);
            }
          });
          
          // Convert to array and filter out clients with no instances
          const clientsArray = Object.values(clientsMap).filter(client => client.instances.length > 0);
          setClients(clientsArray);

          console.log('Registered clients loaded:', clientsArray);

          if (clientsArray.length === 0) {
            console.warn('No clients found in database response');
            // Set fallback data
            const fallbackClients = [{ name: 'Sample Client', instances: ['PROD', 'DEV'] }];
            setClients(fallbackClients);
            // Auto-set the first (only) client name
            setNewUpdate(prev => ({ ...prev, clientName: fallbackClients[0].name }));
          } else {
            // Auto-set the first (only) client name
            setNewUpdate(prev => ({ ...prev, clientName: clientsArray[0].name }));
          }
        } else {
          console.warn('No databases found in API response');
          const fallbackClients = [{ name: 'Sample Client', instances: ['PROD', 'DEV'] }];
          setClients(fallbackClients);
          // Auto-set the first (only) client name
          setNewUpdate(prev => ({ ...prev, clientName: fallbackClients[0].name }));
        }
      } catch (err) {
        console.error('Error fetching registered clients:', err);
        // Fallback to sample data if API fails
        const fallbackClients = [{ name: 'Sample Client', instances: ['PROD', 'DEV'] }];
        setClients(fallbackClients);
        // Auto-set the first (only) client name
        setNewUpdate(prev => ({ ...prev, clientName: fallbackClients[0].name }));
        console.log('Using fallback client data due to API error');
      } finally {
        setLoadingClients(false);
      }
    };

    // Client Updates Handlers
    const handleSendUpdate = async () => {
      if (!newUpdate.clientName || !newUpdate.instanceName || !newUpdate.message.trim()) {
        setError('Please fill in all required fields');
        return;
      }

      setSendingUpdate(true);
      try {
        // Send update via API
        const response = await api.post('/api/auth/dba/updates/', {
          client_name: newUpdate.clientName,
          instance_name: newUpdate.instanceName,
          update_type: newUpdate.type,
          message: newUpdate.message
        });
        
        if (response.data.success) {
          const createdUpdate = response.data.update;
          console.log('Update sent successfully:', createdUpdate);
          
          // Update local state
          setClientUpdates(prev => [createdUpdate, ...prev]);
          setNewUpdate({ clientName: '', instanceName: '', type: 'info', message: '' });
          setSuccess(`Update sent successfully to ${newUpdate.clientName} developers`);
          
          // Auto-close modal after success
          setTimeout(() => {
            setShowClientUpdatesModal(false);
          }, 2000);
        } else {
          throw new Error(response.data.error || 'Failed to send update');
        }
        
      } catch (err) {
        console.error('Failed to send update:', err);
        const errorMessage = err.response?.data?.error || err.response?.data?.details || err.message || 'Failed to send update. Please try again.';
        setError(errorMessage);
      } finally {
        setSendingUpdate(false);
      }
    };

    const handleClearUpdates = async () => {
      if (window.confirm('Are you sure you want to clear all updates from your view? This will not affect developers who can still see the updates until they dismiss them individually.')) {
        try {
          // Clear updates via API
          const response = await api.delete('/api/auth/dba/updates/clear/');
          
          if (response.data.success) {
            setClientUpdates([]);
            setSuccess(`${response.data.cleared_count} updates have been cleared from your view. Developers can still see them until they dismiss them individually.`);
            console.log('Updates cleared from DBA view:', response.data);
          } else {
            throw new Error(response.data.error || 'Failed to clear updates');
          }
        } catch (err) {
          console.error('Failed to clear updates:', err);
          const errorMessage = err.response?.data?.error || err.message || 'Failed to clear updates. Please try again.';
          setError(errorMessage);
        }
      }
    };

    const handleUpdateInputChange = (field, value) => {
      setNewUpdate(prev => ({ ...prev, [field]: value }));
      
      // Auto-populate instances when client is selected
      if (field === 'clientName') {
        const client = clients.find(c => c.name === value);
        if (client && client.instances.length > 0) {
          setNewUpdate(prev => ({ ...prev, instanceName: client.instances[0] }));
        }
      }
    };

    const getUpdateTypeIcon = (type) => {
      switch (type) {
        case 'maintenance': return <Settings size={20} />;
        case 'outage': return <AlertTriangle size={20} />;
        case 'resolved': return <CheckCircle size={20} />;
        default: return <Bell size={20} />;
      }
    };

    const formatUpdateTime = (timestamp) => {
      const now = new Date();
      const diff = now - new Date(timestamp);
      const minutes = Math.floor(diff / (1000 * 60));
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);

      if (days > 0) return `${days}d ago`;
      if (hours > 0) return `${hours}h ago`;
      if (minutes > 0) return `${minutes}m ago`;
      return 'Just now';
    };

    const formatLastConnected = (databaseId, isConnected) => {
      if (isConnected) {
        return 'Connected';
      }
      
      // Get the timestamp for this specific database
      const timestamp = connectionTimestamps.get(databaseId);
      if (!timestamp) {
        return 'Never';
      }
      
      const now = new Date();
      const diffInMinutes = Math.floor((now - timestamp) / (1000 * 60));
      
      if (diffInMinutes < 1) {
        return 'Just now';
      } else if (diffInMinutes < 60) {
        return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
      } else if (diffInMinutes < 1440) {
        const hours = Math.floor(diffInMinutes / 60);
        return `${hours} hour${hours > 1 ? 's' : ''} ago`;
      } else {
        const days = Math.floor(diffInMinutes / 1440);
        return `${days} day${days > 1 ? 's' : ''} ago`;
      }
    };

    const filteredDatabases = databases?.filter(db =>
      db.db_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      db.db_hostname?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const renderHomeContent = () => (
      <>
        <StatsGrid>
          <StatCard
            accent="#3b82f6"
            clickable={true}
            onClick={() => setShowBounceRequestsModal(true)}
          >
            <div className="stat-header">
              <div className="stat-info">
                <p className="title">Bounce Requests</p>
                <p className="value">{bounceRequests.filter(r => r.status === 'pending').length}</p>
              </div>
              <div className="icon">
                <Database size={24} />
              </div>
            </div>
            <div className="stat-trend">
              <TrendingUp size={12} />
              View All Requests
            </div>
          </StatCard>

          <StatCard
            accent="#f59e0b"
            clickable={true}
            onClick={() => setShowRequestsModal(true)}
          >
            <div className="stat-header">
              <div className="stat-info">
                <p className="title">Responsibility Requests</p>
                <p className="value">{responsibilityRequests.filter(r => r.status === 'pending').length}</p>
              </div>
              <div className="icon">
                <User size={24} />
              </div>
            </div>
            <div className="stat-trend">
              <TrendingUp size={12} />
              View All Requests
            </div>
          </StatCard>

          <StatCard 
            accent="#8b5cf6" 
            clickable={true}
            onClick={() => setShowClientUpdatesModal(true)}
          >
            <div className="stat-header">
              <div className="stat-info">
                <p className="title">Client Updates</p>
                <p className="value">{clientUpdates.length}</p>
              </div>
              <div className="icon">
                <Bell size={24} />
              </div>
            </div>
            <div className="stat-trend">
              <TrendingUp size={12} />
              Send Notifications
            </div>
          </StatCard>

        </StatsGrid>

        <ContentSection>
          <SectionHeader>
            <div className="section-title">
              <h2>Your Databases</h2>
              <div className="badge">{databases?.length || 0} Total</div>
            </div>
          </SectionHeader>

          <DatabaseTable>
            <div className="table-header">
              <div>Database</div>
              <div>Type</div>
              <div>Status</div>
              <div>Last Connected</div>
              <div>Actions</div>
            </div>

            <div className="table-body">
              {loading ? (
                <LoadingState>Loading databases...</LoadingState>
              ) : filteredDatabases?.length === 0 ? (
                <EmptyState>
                  <Database className="icon" />
                  <h3 className="title">No databases found</h3>
                  <p className="subtitle">
                    {searchTerm ? 'No databases match your search criteria.' : 'No databases have been configured for your account.'}
                  </p>
                </EmptyState>
              ) : (
                filteredDatabases?.map((database) => {
                  const isConnected = connectedDatabase === database.id;
                  const isConnecting = connectingDatabase === database.id;

                  return (
                    <div key={database.id} className={`table-row ${isConnected ? 'connected-row' : ''}`}>
                      <div className="cell database-info">
                        <div>
                          <h4 className="db-name">
                            {database.db_name}
                            {isConnected && <span className="connected-indicator"> (ACTIVE)</span>}
                          </h4>
                          <div className="db-details">
                            {database.db_hostname}
                            {database.port && `:${database.port}`}
                          </div>
                        </div>
                      </div>

                      <div className="cell">
                        <span style={{ color: '#64748b', fontSize: '14px', fontWeight: '500' }}>
                          {database.db_type || 'Oracle'}
                        </span>
                      </div>

                      <div className="cell status">
                        <div className={`status-badge ${isConnected ? 'connected' : 'disconnected'}`}>
                          <div className="dot" />
                          {isConnected ? 'Connected' : 'Disconnected'}
                        </div>
                      </div>

                      <div className="cell">
                        <span style={{ color: '#64748b', fontSize: '14px' }}>
                          {formatLastConnected(database.id, isConnected)}
                        </span>
                      </div>

                      <div className="cell actions">
                        {isConnected ? (
                          <ActionButtonSmall
                            className="disconnect"
                            onClick={() => handleDisconnect(database)}
                          >
                            Disconnect
                          </ActionButtonSmall>
                        ) : (
                          <ActionButtonSmall
                            className={`connect ${isConnecting ? 'loading' : ''}`}
                            onClick={() => handleConnect(database)}
                            disabled={isConnecting}
                          >
                            {isConnecting ? 'Connecting...' : 'Connect'}
                          </ActionButtonSmall>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </DatabaseTable>
        </ContentSection>
      </>
    );

    const renderMonitoringContent = () => {
      if (!connectedDatabase) {
        return (
          <ContentSection>
            <EmptyState>
              <Activity className="icon" />
              <h3 className="title">No Database Connected</h3>
              <p className="subtitle">Please connect to a database from the Home tab to view monitoring data.</p>
            </EmptyState>
          </ContentSection>
        );
      }

      const connectedDb = databases.find(db => db.id === connectedDatabase);
      
      return (
        <>
          <RealTimeMonitoringDashboard
            databaseId={connectedDatabase}
            databaseName={connectedDb?.db_name}
            clientName={connectedDb?.client_name}
            connectedDatabase={connectedDatabase}
            databases={databases}
            blockingSessions={blockingSessions}
            blockingLoading={blockingLoading}
            blockingError={blockingError}
            fetchBlockingSessions={fetchBlockingSessions}
            selectedBlockingSession={selectedBlockingSession}
            setSelectedBlockingSession={setSelectedBlockingSession}
          />
        </>
      );
    };

    // LOG&File Handler Functions - Independent from Developer dashboard
    const handleFetchAlertLogs = useCallback(() => {
        // Check if database is connected
        if (!connectedDatabase) {
            setError('Please connect to a database first to fetch alert logs.');
            return;
        }
        // Show the modal to get user input
        setShowAlertLogsModal(true);
    }, [connectedDatabase]);

    const handleLogFileClick = useCallback(() => {
        // Check if database is connected
        if (!connectedDatabase) {
            setError('Please connect to a database first to fetch log files.');
            return;
        }
        // Show the modal to get request ID
        setShowLogFileModal(true);
    }, [connectedDatabase]);

    const handleOutputFileClick = useCallback(() => {
        if (!connectedDatabase) {
            setError('Please connect to a database first.');
            return;
        }
        setShowOutputFileModal(true);
    }, [connectedDatabase]);

    const handleLdtFileClick = useCallback(() => {
        if (!connectedDatabase) {
            setError('Please connect to a database first.');
            return;
        }
        setShowLdtModal(true);
    }, [connectedDatabase]);

    const handlePackageClick = useCallback(() => {
        console.log('🎯 Package card clicked!');
        setShowPackageModal(true);
    }, []);

    const handleViewsClick = useCallback(() => {
        console.log('🎯 Views card clicked!');
        setShowViewsModal(true);
    }, []);

    const handleFileExportClick = useCallback(() => {
        setShowModuleExportModal(true);
    }, []);

    const handleInactiveSessionClick = useCallback(() => {
        setShowInactiveSessionModal(true);
    }, []);

    // Fetch FNDLOAD types from backend
    const fetchFndloadTypes = useCallback(async () => {
        try {
            const { apiLdt } = await import('../services/api.js');
            const response = await apiLdt.get('/api/auth/get-fndload-types/');

            if (response.data.success) {
                setFndloadTypes(response.data.fndload_types);
                console.log('FNDLOAD types loaded:', response.data.fndload_types);
            } else {
                setError(response.data.error || 'Failed to fetch FNDLOAD types');
            }
        } catch (err) {
            console.error('Error fetching FNDLOAD types:', err);
            setError('Failed to fetch FNDLOAD types');
        }
    }, []);

    // Execute FNDLOAD command
    const executeFndloadCommand = useCallback(async () => {
        try {
            if (!selectedFndloadType) {
                setLdtError('Please select an FNDLOAD type.');
                return;
            }

            const connectedDb = databases.find(db => db.id === connectedDatabase);
            if (!connectedDb) {
                setLdtError('No connected database found. Please connect to a database first.');
                return;
            }

            // Validate all required inputs are filled
            const requiredInputs = getRequiredInputsForType(selectedFndloadType);
            for (const input of requiredInputs) {
                if (!ldtInputs[input] || !ldtInputs[input].trim()) {
                    setLdtError(`Please enter ${input}`);
                    return;
                }
            }

            if (!ldtInputs.ldt_file || !ldtInputs.ldt_file.trim()) {
                setLdtError('Please enter LDT filename');
                return;
            }

            const { apiLdt } = await import('../services/api.js');

            setLdtLoading(true);
            setLdtError(null);
            setLdtProgress('Executing FNDLOAD command...');

            const response = await apiLdt.post('/api/auth/execute-fndload-command/', {
                fndload_type: selectedFndloadType,
                inputs: ldtInputs,
                database_id: connectedDb.id
            });

            if (response.data.success) {
                setSuccess(response.data.message);
                setLdtProgress('');

                // Download the LDT file
                if (response.data.ldt_filename) {
                    const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';
                    const downloadUrl = `${API_BASE_URL}/api/auth/download-ldt/${encodeURIComponent(response.data.ldt_filename)}`;
                    console.log('Downloading LDT file from:', downloadUrl);

                    try {
                        const { apiLdt } = await import('../services/api.js');
                        const downloadResponse = await apiLdt.get(`/api/auth/download-ldt/${encodeURIComponent(response.data.ldt_filename)}`, {
                            responseType: 'blob'
                        });

                        // Create blob and download
                        const blob = new Blob([downloadResponse.data]);
                        const url = window.URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = response.data.ldt_filename;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        window.URL.revokeObjectURL(url);

                        setSuccess(`LDT file ${response.data.ldt_filename} downloaded successfully!`);
                    } catch (downloadError) {
                        console.error('Download error:', downloadError);
                        setLdtError(`Failed to download file: ${downloadError.message}`);
                    }
                }

                // Close modals and reset form
                setShowLdtFormModal(false);
                setShowLdtModal(false);
                setSelectedFndloadType('');
                setLdtInputs({});
                setLdtError(null);
            } else {
                setLdtError(response.data.error || 'Failed to execute FNDLOAD command');
                setLdtProgress('');
            }
        } catch (err) {
            console.error('Error executing FNDLOAD command:', err);
            console.log('Error response data:', err.response?.data);
            const errorMsg = err.response?.data?.error || err.message || 'Failed to execute FNDLOAD command';
            console.log('Setting ldtError to:', errorMsg);
            setLdtError(errorMsg);
            setLdtProgress('');
        } finally {
            setLdtLoading(false);
        }
    }, [selectedFndloadType, ldtInputs, connectedDatabase, databases]);

    // Get required inputs for selected FNDLOAD type
    const getRequiredInputsForType = useCallback((fndloadType) => {
        const inputMapping = {
            "Request Group": ["REQUEST_GROUP_NAME", "APPLICATION_SHORT_NAME"],
            "Concurrent Program": ["CONCURRENT_PROGRAM_NAME", "APPLICATION_SHORT_NAME"],
            "Value Set": ["FLEX_VALUE_SET_NAME"],
            "Descriptive Flexfields": ["DESCRIPTIVE_FLEXFIELD_NAME", "APPLICATION_SHORT_NAME"],
            "Lookup": ["LOOKUP_TYPE", "APPLICATION_SHORT_NAME"],
            "Menu": ["MENU_NAME"],
            "Request Sets": ["REQUEST_SET_NAME"],
            "Responsibility": ["RESPONSIBILITY_KEY", "APPLICATION_SHORT_NAME"],
            "Form Personalization": ["FUNCTION_NAME"],
            "Form Definition": ["FORM_NAME", "APPLICATION_SHORT_NAME"],
            "Form Functions": ["FUNCTION_NAME", "FUNCTION_APP_SHORT_NAME"],
            "Message": ["MESSAGE_NAME", "APPLICATION_SHORT_NAME"],
            "Alerts": ["ALERT_NAME", "APPLICATION_SHORT_NAME"]
        };
        return inputMapping[fndloadType] || [];
    }, []);

    // Load FNDLOAD types when component mounts
    useEffect(() => {
        fetchFndloadTypes();
    }, [fetchFndloadTypes]);

    // Fetch output file from server
    const fetchOutputFile = useCallback(async () => {
        try {
            if (!outputRequestId.trim()) {
                setError('Please enter a Request ID.');
                return;
            }

            const connectedDb = databases.find(db => db.id === connectedDatabase);
            if (!connectedDb) {
                setError('No connected database found. Please connect to a database first.');
                return;
            }

            // Load long-running API service for output file fetching
            const { apiLongRunning } = await import('../services/api.js');

            setOutputFileLoading(true);
            setError(null);
            setSuccess(null);
            setOutputFileProgress('Initializing output file fetch...');

            // Progress simulation
            const progressMessages = [
                'Connecting to Oracle database...',
                'Querying output file path...',
                'Establishing SSH connection...',
                'Downloading file from remote server...',
                'Preparing download...'
            ];

            let messageIndex = 0;
            const progressInterval = setInterval(() => {
                if (messageIndex < progressMessages.length - 1) {
                    setOutputFileProgress(progressMessages[messageIndex]);
                    messageIndex++;
                }
            }, 2000);

            try {
                console.log('Debug - Database ID:', connectedDb.id);
                console.log('Debug - Output Request ID:', outputRequestId.trim());

                // Call backend API to fetch output file with longer timeout
                const response = await apiLongRunning.post('/api/auth/fetch-output-file/', {
                    database_id: connectedDb.id,
                    request_id: outputRequestId.trim()
                });

                clearInterval(progressInterval);
                setOutputFileProgress('File retrieved successfully!');

                if (response.data.success) {
                    // Create a blob and download the file
                    const blob = new Blob([response.data.content], { type: 'text/plain' });
                    const url = window.URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = response.data.filename || `outputfile_${outputRequestId}.txt`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);

                    setSuccess(`Output file for Request ID ${outputRequestId} downloaded successfully!`);
                    setShowOutputFileModal(false);
                    setOutputRequestId('');
                } else {
                    setError(response.data.error || 'Failed to fetch output file');
                }
            } catch (err) {
                clearInterval(progressInterval);
                console.error('Error fetching output file:', err);
                setError(err.response?.data?.error || err.message || 'Failed to fetch output file');
                setOutputFileProgress('');
            } finally {
                setOutputFileLoading(false);
            }
        } catch (err) {
            console.error('Error in fetchOutputFile:', err);
            setError('Failed to fetch output file');
            setOutputFileProgress('');
            setOutputFileLoading(false);
        }
    }, [outputRequestId, connectedDatabase, databases]);

    // Fetch alert logs from server
    const fetchAlertLogsFromServer = useCallback(async () => {
        try {
            if (!alertLogsLines || parseInt(alertLogsLines) <= 0) {
                setError('Please enter a valid number of lines to fetch.');
                return;
            }

            const connectedDb = databases.find(db => db.id === connectedDatabase);
            if (!connectedDb) {
                setError('No connected database found. Please connect to a database first.');
                return;
            }

            setAlertLogsLoading(true);
            setError(null);

            const response = await api.post('/api/auth/fetch-alert-logs/', {
                database_id: connectedDb.id,
                lines: parseInt(alertLogsLines)
            });

            if (response.data.success) {
                setAlertLogsContent(response.data.content || 'No alert logs found.');
                setShowAlertLogsResults(true);
                setSuccess(`Alert logs fetched successfully! (${alertLogsLines} lines)`);
            } else {
                setError(response.data.error || 'Failed to fetch alert logs');
            }
        } catch (err) {
            console.error('Error fetching alert logs:', err);
            const errorMsg = err.response?.data?.error || err.message || 'Network error';

            // Provide more helpful error message for common issues
            if (errorMsg.includes('getaddrinfo failed') || errorMsg.includes('11001')) {
                setError('Failed to connect to database server. Please check:\n• Database hostname/IP is correct\n• Server is reachable from your network\n• SSH credentials are configured properly');
            } else if (errorMsg.includes('SSH credentials')) {
                setError('SSH credentials are not configured. Please configure hostname, username, and password in database settings.');
            } else if (errorMsg.includes('Alert log path')) {
                setError('Alert log path is not configured for this database. Please configure it in database settings.');
            } else {
                setError(`Failed to fetch alert logs: ${errorMsg}`);
            }
        } finally {
            setAlertLogsLoading(false);
        }
    }, [alertLogsLines, connectedDatabase, databases]);

    // Fetch log file from server
    const fetchLogFile = useCallback(async () => {
        try {
            if (!requestId || requestId.trim() === '') {
                setError('Please enter a valid Request ID.');
                return;
            }

            const connectedDb = databases.find(db => db.id === connectedDatabase);
            if (!connectedDb) {
                setError('No connected database found. Please connect to a database first.');
                return;
            }

            setLogFileLoading(true);
            setError(null);
            setLogFileProgress('Starting log file fetch...');

            const response = await api.post('/api/auth/fetch-log-file/', {
                database_id: connectedDb.id,
                request_id: requestId.trim()
            }, { timeout: 30000 });

            if (response.data.success) {
                const blob = new Blob([response.data.content], { type: 'text/plain' });
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = response.data.filename || `logfile_${requestId}.log`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);

                setSuccess(`Log file for Request ID ${requestId} downloaded successfully!`);
                setShowLogFileModal(false);
                setRequestId('');
            } else {
                setError(response.data.error || 'Failed to fetch log file');
            }
        } catch (err) {
            console.error('Error fetching log file:', err);
            setError(`Failed to fetch log file: ${err.response?.data?.error || err.message || 'Network error'}`);
        } finally {
            setLogFileLoading(false);
            setLogFileProgress('');
        }
    }, [requestId, connectedDatabase, databases]);

    // Fetch concurrent programs
    const fetchConcurrentPrograms = useCallback(async () => {
        if (!connectedDatabase) {
            setConcurrentProgramsError('Please connect to a database first.');
            return;
        }

        setLoadingConcurrentPrograms(true);
        setConcurrentProgramsError(null);

        try {
            const response = await api.get(`/api/auth/concurrent-programs/?database_id=${connectedDatabase}`);

            if (response.data.status === 'success') {
                setConcurrentPrograms(response.data.data);
            } else {
                setConcurrentProgramsError(response.data.message || 'Failed to fetch concurrent programs');
            }
        } catch (err) {
            console.error('Error fetching concurrent programs:', err);
            setConcurrentProgramsError(err.response?.data?.message || 'Failed to fetch concurrent programs');
        } finally {
            setLoadingConcurrentPrograms(false);
        }
    }, [connectedDatabase]);

    // Kill concurrent program
    const killConcurrentProgram = useCallback(async (requestId) => {
        if (!connectedDatabase) {
            setConcurrentProgramsError('Please connect to a database first.');
            return;
        }

        const confirmed = window.confirm(`Are you sure you want to kill concurrent program ${requestId}?`);
        if (!confirmed) return;

        try {
            const response = await api.post('/api/auth/concurrent-programs/kill/', {
                database_id: connectedDatabase,
                request_id: requestId
            });

            if (response.data.status === 'success') {
                setSuccess(response.data.message);
                // Refresh the list
                fetchConcurrentPrograms();
            } else {
                setError(response.data.message || 'Failed to kill concurrent program');
            }
        } catch (err) {
            console.error('Error killing concurrent program:', err);
            setError(err.response?.data?.message || 'Failed to kill concurrent program');
        }
    }, [connectedDatabase, fetchConcurrentPrograms]);

    // Handle concurrent programs card click
    const handleConcurrentProgramsClick = useCallback(() => {
        if (!connectedDatabase) {
            setError('Please connect to a database first.');
            return;
        }
        setShowConcurrentProgramsModal(true);
        fetchConcurrentPrograms();
    }, [connectedDatabase, fetchConcurrentPrograms]);

    // Analyze alert logs with AI
    const analyzeAlertLogs = useCallback(async () => {
        try {
            if (!alertLogsContent) {
                setError('No alert logs to analyze. Please fetch logs first.');
                return;
            }

            setAnalyzingLogs(true);
            setError(null);
            setSuccess('AI analysis in progress... This may take up to 60 seconds.');

            const response = await api.post('/api/auth/analyze-alert-logs/', {
                content: alertLogsContent,
                lines: alertLogsLines
            }, { timeout: 120000 });

            if (response.data.success) {
                setAlertLogsAnalysis(response.data.analysis || 'Analysis completed successfully.');
                setShowAnalysis(true);
                setSuccess('AI analysis completed successfully!');
            } else {
                setError(response.data.error || 'Failed to analyze alert logs');
            }
        } catch (err) {
            console.error('Error analyzing alert logs:', err);
            if (err.response?.status === 504) {
                setError('Analysis timed out. The logs might be too large to process. Try with fewer lines.');
            } else {
                setError(`Failed to analyze alert logs: ${err.response?.data?.error || err.message || 'Network error'}`);
            }
        } finally {
            setAnalyzingLogs(false);
        }
    }, [alertLogsContent, alertLogsLines]);

    const renderLogFileContent = () => {
      return (
        <ContentSection>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '20px',
            marginTop: '24px'
          }}>
            {/* Card 1 - Alert Logs */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(59, 130, 246, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handleFetchAlertLogs}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(59, 130, 246, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(59, 130, 246, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(59, 130, 246, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)'
                }}>
                  <Activity size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    Alert Logs
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    Real-time database monitoring
                  </p>
                </div>
              </div>
            </div>

            {/* Card 2 - Log Files */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(239, 68, 68, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handleLogFileClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(239, 68, 68, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)'
                }}>
                  <FileText size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    Log Files
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    System log file management
                  </p>
                </div>
              </div>
            </div>

            {/* Card 3 - Output Files */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(139, 92, 246, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handleOutputFileClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(139, 92, 246, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(139, 92, 246, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(139, 92, 246, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(139, 92, 246, 0.25)'
                }}>
                  <Upload size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    Output Files
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    Database output management
                  </p>
                </div>
              </div>
            </div>

            {/* Card 4 - LDT Files */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(16, 185, 129, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handleLdtFileClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
                }}>
                  <Archive size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    LDT Files
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    Data transfer file management
                  </p>
                </div>
              </div>
            </div>

            {/* Card 5 - Packages */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(245, 158, 11, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handlePackageClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(245, 158, 11, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(245, 158, 11, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(245, 158, 11, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)'
                }}>
                  <Package size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    Packages
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    Database package definitions
                  </p>
                </div>
              </div>
            </div>

            {/* Card 6 - Views */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(16, 185, 129, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handleViewsClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #6b7280, #4b5563)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(107, 114, 128, 0.25)'
                }}>
                  <Eye size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    Views
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    Database view definitions
                  </p>
                </div>
              </div>
            </div>

            {/* Card 7 - File Export */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(5, 150, 105, 0.03), rgba(255, 255, 255, 0.8))',
              borderRadius: '16px',
              padding: '20px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(5, 150, 105, 0.08)',
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              overflow: 'hidden',
              position: 'relative',
              backdropFilter: 'blur(10px)'
            }}
            onClick={handleFileExportClick}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(5, 150, 105, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(5, 150, 105, 0.06), rgba(255, 255, 255, 0.9))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(5, 150, 105, 0.03), rgba(255, 255, 255, 0.8))';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                width: '100%'
              }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  background: 'linear-gradient(135deg, #059669, #047857)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)'
                }}>
                  <Database size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '17px',
                    fontWeight: '700',
                    margin: '0 0 4px 0',
                    letterSpacing: '-0.02em'
                  }}>
                    File Export
                  </h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '13px',
                    margin: 0,
                    fontWeight: '500',
                    opacity: 0.9
                  }}>
                    Export data in various formats
                  </p>
                </div>
              </div>
            </div>
          </div>
        </ContentSection>
      );
    };

    const renderReportsContent = () => (
      <ContentSection>
        <div style={{
          padding: '32px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '24px',
          maxWidth: '1400px',
          margin: '0 auto'
        }}>
          {/* Card 1 - Concurrent Programs */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(59, 130, 246, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onClick={handleConcurrentProgramsClick}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(59, 130, 246, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(59, 130, 246, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(59, 130, 246, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)'
              }}>
                <Play size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Concurrent Programs
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Manage concurrent programs
                </p>
              </div>
            </div>
          </div>

          {/* Card 2 - Advanced Query Lookup */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(139, 92, 246, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onClick={() => setShowAdvancedQueryModal(true)}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(139, 92, 246, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(139, 92, 246, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(139, 92, 246, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(139, 92, 246, 0.25)'
              }}>
                <FileCog size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Advanced Query Lookup
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Query configuration tools
                </p>
              </div>
            </div>
          </div>

          {/* Card 3 - Create User */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(16, 185, 129, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onClick={() => setShowCreateUserModal(true)}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
              }}>
                <UserPlus size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Create User
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Add new database users
                </p>
              </div>
            </div>
          </div>

          {/* Card 4 - Inactive Sessions */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.03), rgba(255, 255, 255, 0.8))',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)',
            border: '1px solid rgba(239, 68, 68, 0.08)',
            height: '140px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
            position: 'relative',
            backdropFilter: 'blur(10px)'
          }}
          onClick={handleInactiveSessionClick}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(239, 68, 68, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.06), rgba(255, 255, 255, 0.9))';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.03), rgba(255, 255, 255, 0.8))';
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)'
              }}>
                <UserX size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '17px',
                  fontWeight: '700',
                  margin: '0 0 4px 0',
                  letterSpacing: '-0.02em'
                }}>
                  Inactive Sessions
                </h3>
                <p style={{
                  color: '#6b7280',
                  fontSize: '13px',
                  margin: 0,
                  fontWeight: '500',
                  opacity: 0.9
                }}>
                  Manage inactive sessions
                </p>
              </div>
            </div>
          </div>
        </div>
      </ContentSection>
    );

    // const renderChatbotContent = () => (
    //   <ContentSection>
    //     <div
    //       style={{
    //         //padding: "50px",
    //       //   display: "flex",
    //       //   flexDirection: "column",
    //       //   alignItems: "center",
    //       //   gap: "24px",
    //       //   maxWidth: "1400px",
    //         margin: "0 auto",
    //       }}
    //     >
    //       <div
    //         style={{
    //           width: "100%",
    //           height: "80vh",
    //           background: "white",
    //           // borderRadius: "16px",
    //           // boxShadow:
    //           //   "0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)",
    //           // border: "1px solid rgba(59, 130, 246, 0.08)",
    //           // overflow: "hidden",
    //           position: "relative",
    //         }}
    //       >
    //         <iframe
    //           src="http://127.0.0.1:8002/"              
    //           style={{
    //             width: "100%",
    //             height: "100%",
    //             border: "none",
    //           }}
    //         ></iframe>           
    //       </div>
    //     </div>
    //   </ContentSection>
    // );    

    const renderContent = () => {
      switch (activeTab) {
        case 'home':
          return renderHomeContent();
        case 'monitoring':
          return renderMonitoringContent();
        case 'logfile':
          return renderLogFileContent();
        case 'reports':
          return renderReportsContent();
        // case 'chatbot':
        //   return renderChatbotContent();
        default:
          return renderHomeContent();
      }
    };

    return (
      <DashboardContainer>
        <style>{`
          @keyframes modalSlideIn {
            from {
              opacity: 0;
              transform: scale(0.95) translateY(-20px);
            }
            to {
              opacity: 1;
              transform: scale(1) translateY(0);
            }
          }
        `}</style>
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
            {activeTab === 'home' && (
              <SearchBox>
                <Search className="search-icon" />
                <input
                  type="text"
                  placeholder="Search databases..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </SearchBox>
            )}

            <UserMenuContainer className="user-menu-container">
              <UserMenuButton
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                isOpen={userMenuOpen}
              >
                <div className="avatar">
                  {user?.first_name?.[0] || user?.username?.[0] || 'U'}
                </div>
                <div className="user-info">
                  <div className="name">{user?.first_name} {user?.last_name}</div>
                  <div className="role">DBA</div>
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

        <NavigationSection>
          <Navigation>
            <div 
              className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
              onClick={() => setActiveTab('home')}
            >
              <Home className="icon" />
              Home
            </div>
            <div 
              className={`nav-item ${activeTab === 'monitoring' ? 'active' : ''}`}
              onClick={() => setActiveTab('monitoring')}
            >
              <Activity className="icon" />
              Monitoring
            </div>
            <div
              className={`nav-item ${activeTab === 'logfile' ? 'active' : ''}`}
              onClick={() => setActiveTab('logfile')}
            >
              <FileText className="icon" />
              Log&File
            </div>
            <div
              className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`}
              onClick={() => setActiveTab('reports')}
            >
              <Layers className="icon" />
              Application and Database
            </div>
             {/* <div
              className={`nav-item ${activeTab === 'chatbot' ? 'active' : ''}`}
              onClick={() => setActiveTab('chatbot')}
            >
              <Bot className="icon" />
              Chatbot
            </div> */}
            {/* <div
              className={`nav-item ${activeTab === 'awr' ? 'active' : ''}`}
              onClick={() => setActiveTab('awr')}
            >
              <ClipboardCheck className="icon" />
              AWR
            </div> */}
          </Navigation>
        </NavigationSection>

        <MainContent $isFullWidth={activeTab === 'chatbot'}>
          {success && <AlertBanner type="success">{success}</AlertBanner>}
          {error && <AlertBanner type="error">{error}</AlertBanner>}
          
          {renderContent()}
        </MainContent>
        
        {/* Client Updates Modal */}
        {showClientUpdatesModal && (
          <UpdatesModalOverlay onClick={(e) => e.target === e.currentTarget && setShowClientUpdatesModal(false)}>
            <UpdatesModalContent>
              <UpdatesModalHeader>
                <h2>
                  <div className="icon">
                    <Bell size={20} />
                  </div>
                  Client Updates & Notifications
                </h2>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    onClick={fetchRegisteredClients}
                    disabled={loadingClients}
                    style={{
                      width: '40px',
                      height: '40px',
                      border: 'none',
                      background: 'transparent',
                      borderRadius: '8px',
                      cursor: loadingClients ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease',
                      opacity: loadingClients ? 0.7 : 1
                    }}
                    onMouseEnter={(e) => {
                      if (!loadingClients) {
                        e.target.style.background = 'rgba(255, 255, 255, 0.2)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'transparent';
                    }}
                    title="Refresh client list"
                  >
                    <RotateCw 
                      size={18} 
                      color="white"
                      style={{
                        animation: loadingClients ? 'spin 1s linear infinite' : 'none'
                      }}
                    />
                  </button>
                  <button
                    onClick={handleClearUpdates}
                    style={{
                      width: '40px',
                      height: '40px',
                      border: 'none',
                      background: 'transparent',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease',
                      color: '#ef4444'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'rgba(239, 68, 68, 0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'transparent';
                    }}
                    title="Clear all updates from your view (developers will still see them)"
                  >
                    <AlertTriangle size={20} />
                  </button>
                  <button
                    onClick={() => setShowClientUpdatesModal(false)}
                    style={{
                      width: '40px',
                      height: '40px',
                      border: 'none',
                      background: 'transparent',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.2)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'transparent';
                    }}
                    title="Close modal"
                  >
                    <X size={20} color="white" />
                  </button>
                </div>
              </UpdatesModalHeader>
              
              <UpdatesModalBody>
                {/* Send New Update Form */}
                <UpdateFormSection>
                  <h3>
                    <div className="icon">
                      <TrendingUp size={16} />
                    </div>
                    Send New Update
                  </h3>
                  
                  {/* Update Type Selector */}
                  <UpdateTypeSelector>
                    <div 
                      className={`type-option ${newUpdate.type === 'info' ? 'selected' : ''}`}
                      onClick={() => handleUpdateInputChange('type', 'info')}
                    >
                      <Bell className="icon" />
                      <div className="title">Information</div>
                      <div className="desc">General updates</div>
                    </div>
                    <div 
                      className={`type-option ${newUpdate.type === 'maintenance' ? 'selected' : ''}`}
                      onClick={() => handleUpdateInputChange('type', 'maintenance')}
                    >
                      <Settings className="icon" />
                      <div className="title">Maintenance</div>
                      <div className="desc">Planned downtime</div>
                    </div>
                    <div 
                      className={`type-option ${newUpdate.type === 'outage' ? 'selected' : ''}`}
                      onClick={() => handleUpdateInputChange('type', 'outage')}
                    >
                      <AlertTriangle className="icon" />
                      <div className="title">Outage</div>
                      <div className="desc">Service disruption</div>
                    </div>
                    <div 
                      className={`type-option ${newUpdate.type === 'resolved' ? 'selected' : ''}`}
                      onClick={() => handleUpdateInputChange('type', 'resolved')}
                    >
                      <CheckCircle className="icon" />
                      <div className="title">Resolved</div>
                      <div className="desc">Issue fixed</div>
                    </div>
                  </UpdateTypeSelector>
                  
                  <FormGroup>
                    <label>
                      <Database size={16} />
                      Instance Name *
                    </label>
                    <select
                      value={newUpdate.instanceName}
                      onChange={(e) => handleUpdateInputChange('instanceName', e.target.value)}
                      disabled={loadingClients}
                    >
                      <option value="">
                        {loadingClients ? 'Loading instances...' : 'Select Instance'}
                      </option>
                      {clients.length > 0 && clients[0].instances.map(instance => (
                        <option key={instance} value={instance}>
                          {instance}
                        </option>
                      ))}
                    </select>
                  </FormGroup>
                  
                  <FormGroup>
                    <label>
                      <Bell size={16} />
                      Update Message *
                    </label>
                    <textarea 
                      value={newUpdate.message}
                      onChange={(e) => handleUpdateInputChange('message', e.target.value)}
                      placeholder="Enter the update message for developers..."
                      rows={4}
                    />
                  </FormGroup>
                  
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
                    <SendButton
                      onClick={handleSendUpdate}
                      disabled={sendingUpdate || !newUpdate.instanceName || !newUpdate.message.trim()}
                    >
                      {sendingUpdate ? (
                        <>
                          <RotateCw size={16} className="animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <TrendingUp size={16} />
                          Send Update
                        </>
                      )}
                    </SendButton>
                  </div>
                </UpdateFormSection>
                
                {/* Recent Updates List */}
                <UpdatesList>
                  <div className="section-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Activity size={20} />
                      Recent Updates ({clientUpdates.length})
                    </div>
                    {clientUpdates.length > 0 && (
                      <button
                        onClick={handleClearUpdates}
                        style={{
                          padding: '6px 12px',
                          border: '1px solid #e5e7eb',
                          background: 'white',
                          color: '#64748b',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: '500',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.2s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.background = '#fef2f2';
                          e.target.style.borderColor = '#fecaca';
                          e.target.style.color = '#dc2626';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.background = 'white';
                          e.target.style.borderColor = '#e5e7eb';
                          e.target.style.color = '#64748b';
                        }}
                        title="Clear all updates from your view (developers will still see them)"
                      >
                        <X size={12} />
                        Clear All
                      </button>
                    )}
                  </div>

                  {clientUpdates.length === 0 ? (
                    <EmptyState>
                      <Bell className="icon" />
                      <h3 className="title">No Updates Sent</h3>
                      <p className="subtitle">Send your first client update above.</p>
                    </EmptyState>
                  ) : (
                    clientUpdates.map(update => (
                      <UpdateItem key={update.id}>
                        <div className="update-header">
                          <div className="update-info">
                            <h4 className="client-instance">
                              {update.clientName} - {update.instanceName}
                            </h4>
                            <div className="timestamp">
                              <Activity size={12} />
                              {formatUpdateTime(update.timestamp)} by {update.sentBy}
                            </div>
                          </div>
                          <div className={`update-type ${update.type}`}>
                            {update.type}
                          </div>
                        </div>
                        <p className="update-message">{update.message}</p>
                      </UpdateItem>
                    ))
                  )}
                </UpdatesList>
              </UpdatesModalBody>
            </UpdatesModalContent>
          </UpdatesModalOverlay>
        )}

        {showRequestsModal && (
          <UpdatesModalOverlay onClick={(e) => e.target === e.currentTarget && setShowRequestsModal(false)}>
            <UpdatesModalContent>
              <UpdatesModalHeader>
                <h2>
                  <div className="icon">
                    <User size={22} />
                  </div>
                  Responsibility Requests
                </h2>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', position: 'relative', zIndex: 1 }}>
                  <button
                    onClick={fetchRequests}
                    disabled={loadingRequests}
                    style={{
                      width: '44px',
                      height: '44px',
                      border: 'none',
                      background: 'rgba(255, 255, 255, 0.15)',
                      borderRadius: '10px',
                      cursor: loadingRequests ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.3s ease',
                      opacity: loadingRequests ? 0.7 : 1
                    }}
                    onMouseEnter={(e) => {
                      if (!loadingRequests) {
                        e.target.style.background = 'rgba(255, 255, 255, 0.25)';
                        e.target.style.transform = 'scale(1.05)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.15)';
                      e.target.style.transform = 'scale(1)';
                    }}
                    title="Refresh requests"
                  >
                    <RotateCw
                      size={20}
                      color="white"
                      style={{
                        animation: loadingRequests ? 'spin 1s linear infinite' : 'none'
                      }}
                    />
                  </button>
                  <button
                    onClick={() => setShowRequestsModal(false)}
                    style={{
                      width: '44px',
                      height: '44px',
                      border: 'none',
                      background: 'rgba(255, 255, 255, 0.15)',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.25)';
                      e.target.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.15)';
                      e.target.style.transform = 'scale(1)';
                    }}
                    title="Close modal"
                  >
                    <X size={22} color="white" />
                  </button>
                </div>
              </UpdatesModalHeader>
              
              <UpdatesModalBody>
                <UpdatesList>
                  {loadingRequests ? (
                    <div style={{ textAlign: 'center', padding: '40px' }}>
                      <RotateCw 
                        size={24} 
                        style={{
                          animation: 'spin 1s linear infinite',
                          marginBottom: '16px'
                        }}
                      />
                      <p>Loading requests...</p>
                    </div>
                  ) : responsibilityRequests.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px' }}>
                      <User size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
                      <p>No responsibility requests found</p>
                    </div>
                  ) : (
                    responsibilityRequests.map(request => (
                      <UpdateItem key={request.id} priority={request.priority}>
                        <div className="update-header">
                          <div className="update-meta">
                            <span className="client-name">{request.user_name || `${request.user_first_name} ${request.user_last_name}`}</span>
                            <span className="instance-name">{request.user_email}</span>
                            <span className="timestamp">
                              {new Date(request.created_at).toLocaleString()}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div className="update-type">
                              <span
                                className="type-badge"
                                style={{
                                  background: request.status === 'completed' ? '#16a34a' :
                                            request.status === 'in_progress' ? '#2563eb' :
                                            request.status === 'rejected' ? '#dc2626' : '#ca8a04',
                                  color: 'white'
                                }}
                              >
                                {request.status?.toUpperCase().replace('_', ' ') || 'PENDING'}
                              </span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                console.log('Dismiss button clicked for request:', request.id, 'status:', request.status);
                                handleDismissRequest(request.id, e, request.status);
                              }}
                              disabled={dismissingRequestId === request.id || (request.status !== 'completed' && request.status !== 'rejected')}
                              style={{
                                background: dismissingRequestId === request.id
                                  ? '#e2e8f0'
                                  : (request.status !== 'completed' && request.status !== 'rejected')
                                    ? '#f8fafc'
                                    : 'rgba(0, 0, 0, 0.03)',
                                border: '1px solid rgba(0, 0, 0, 0.08)',
                                color: dismissingRequestId === request.id
                                  ? '#64748b'
                                  : (request.status !== 'completed' && request.status !== 'rejected')
                                    ? '#cbd5e1'
                                    : '#94a3b8',
                                cursor: dismissingRequestId === request.id || (request.status !== 'completed' && request.status !== 'rejected')
                                  ? 'not-allowed'
                                  : 'pointer',
                                padding: '6px',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.3s ease',
                                pointerEvents: 'all',
                                opacity: dismissingRequestId === request.id || (request.status !== 'completed' && request.status !== 'rejected') ? 0.4 : 1
                              }}
                              onMouseEnter={(e) => {
                                if (dismissingRequestId !== request.id && (request.status === 'completed' || request.status === 'rejected')) {
                                  e.currentTarget.style.background = 'linear-gradient(135deg, #fecaca, #fca5a5)';
                                  e.currentTarget.style.color = '#991b1b';
                                  e.currentTarget.style.borderColor = '#dc2626';
                                  e.currentTarget.style.transform = 'scale(1.05)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (dismissingRequestId !== request.id && (request.status === 'completed' || request.status === 'rejected')) {
                                  e.currentTarget.style.background = 'rgba(0, 0, 0, 0.03)';
                                  e.currentTarget.style.color = '#94a3b8';
                                  e.currentTarget.style.borderColor = 'rgba(0, 0, 0, 0.08)';
                                  e.currentTarget.style.transform = 'scale(1)';
                                }
                              }}
                              title={
                                dismissingRequestId === request.id
                                  ? "Dismissing..."
                                  : (request.status !== 'completed' && request.status !== 'rejected')
                                    ? "Request incomplete - Only completed or rejected requests can be dismissed"
                                    : "Dismiss this request"
                              }
                            >
                              {dismissingRequestId === request.id ? (
                                <RotateCw size={16} style={{ pointerEvents: 'none', animation: 'spin 1s linear infinite' }} />
                              ) : (
                                <X size={16} style={{ pointerEvents: 'none' }} />
                              )}
                            </button>
                          </div>
                        </div>
                        <h4 className="request-title">{request.title}</h4>

                        {/* Request Details */}
                        <div style={{
                          marginTop: '8px',
                          padding: '12px',
                          background: '#f8fafc',
                          borderRadius: '6px',
                          border: '1px solid #e2e8f0'
                        }}>
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'auto 1fr',
                            gap: '8px 16px',
                            fontSize: '13px'
                          }}>
                            {/* Service Type */}
                            {request.request_type && request.request_type !== 'database_access' && (
                              <>
                                <div style={{ fontWeight: '600', color: '#374151' }}>Service Type:</div>
                                <div style={{ color: '#6b7280' }}>
                                  {request.request_type === 'forms' && '🔧 Forms Server Listener'}
                                  {request.request_type === 'application' && '🏢 EBS Application'}
                                  {request.request_type === 'database' && '🗄️ Oracle Database'}
                                  {request.request_type === 'concurrent_manager' && '⚙️ Concurrent Manager'}
                                  {request.request_type === 'http_server' && '🌐 Oacore services'}
                                  {request.request_type === 'http_server_process_manager' && '🔄 HTTP Server Process Manager (OPMN)'}
                                  {!['forms', 'application', 'database', 'concurrent_manager', 'http_server', 'http_server_process_manager'].includes(request.request_type) && request.request_type}
                                </div>
                              </>
                            )}

                            {/* Database Instance */}
                            <div style={{ fontWeight: '600', color: '#374151' }}>Database:</div>
                            <div style={{ color: '#6b7280' }}>
                              {request.description?.includes('Database: ')
                                ? request.description.split('Database: ')[1]?.split(' ')[0]?.split('\n')[0] || 'Unknown'
                                : 'Not specified'
                              }
                            </div>

                            {/* Responsibility (if present) */}
                            {request.description?.includes('Responsibility: ') && (
                              <>
                                <div style={{ fontWeight: '600', color: '#374151' }}>Responsibility:</div>
                                <div style={{ color: '#6b7280' }}>
                                  {request.description.split('Responsibility: ')[1]?.split('\n')[0]?.split('Key:')[0]?.trim() || 'N/A'}
                                </div>
                              </>
                            )}

                            {/* Application (if present) */}
                            {request.description?.includes('Application: ') && (
                              <>
                                <div style={{ fontWeight: '600', color: '#374151' }}>Application:</div>
                                <div style={{ color: '#6b7280' }}>
                                  {request.description.split('Application: ')[1]?.split('\n')[0]?.split('Database:')[0]?.trim() || 'N/A'}
                                </div>
                              </>
                            )}

                            {/* Department */}
                            <div style={{ fontWeight: '600', color: '#374151' }}>Department:</div>
                            <div style={{ color: '#6b7280' }}>{request.user_department || 'Not specified'}</div>
                          </div>
                        </div>

                        {/* Justification (simplified) */}
                        {request.description?.includes('Justification: ') && (
                          <div style={{
                            marginTop: '8px',
                            padding: '10px',
                            background: '#fffbeb',
                            borderLeft: '3px solid #f59e0b',
                            borderRadius: '4px',
                            fontSize: '13px',
                            color: '#92400e'
                          }}>
                            <strong>Justification:</strong> {
                              request.description.split('Justification: ')[1]?.split('ACCESS PERIOD')[0]?.trim() || 'Not provided'
                            }
                          </div>
                        )}
                        
                        {/* Access Period Information */}
                        {(request.access_from_date || request.access_to_date) && (
                          <div style={{
                            marginTop: '12px',
                            padding: '8px',
                            background: '#f8fafc',
                            borderRadius: '4px',
                            border: '1px solid #e2e8f0'
                          }}>
                            <div style={{
                              fontSize: '12px',
                              fontWeight: '600',
                              color: '#374151',
                              marginBottom: '4px'
                            }}>
                              📅 Requested Access Period:
                            </div>
                            <div style={{ fontSize: '12px', color: '#6b7280' }}>
                              {request.access_from_date && (
                                <span>
                                  <strong>From:</strong> {new Date(request.access_from_date).toLocaleDateString('en-US', {
                                    weekday: 'short',
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric'
                                  })}
                                </span>
                              )}
                              {request.access_from_date && request.access_to_date && <span> • </span>}
                              {request.access_to_date ? (
                                <span>
                                  <strong>To:</strong> {new Date(request.access_to_date).toLocaleDateString('en-US', {
                                    weekday: 'short',
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric'
                                  })}
                                </span>
                              ) : request.access_from_date && (
                                <span><strong>Duration:</strong> Until manually revoked</span>
                              )}
                            </div>
                          </div>
                        )}
                        
                        <div className="request-type" style={{ 
                          marginTop: '8px', 
                          fontSize: '12px', 
                          color: '#6b7280',
                          textTransform: 'uppercase',
                          fontWeight: '500'
                        }}>
                          {request.request_type?.replace('_', ' ')} Request
                        </div>
                        
                        {/* Action Buttons */}
                        {request.status === 'pending' || request.status === 'in_progress' ? (
                          <div style={{
                            marginTop: '16px',
                            display: 'flex',
                            gap: '10px',
                            justifyContent: 'flex-end'
                          }}>
                            {request.status === 'pending' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  console.log('Approve clicked for request:', request.id);
                                  handleRequestAction(request, 'accept');
                                }}
                                style={{
                                  padding: '10px 20px',
                                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '10px',
                                  fontSize: '13px',
                                  cursor: 'pointer',
                                  fontWeight: '600',
                                  boxShadow: '0 4px 6px rgba(245, 158, 11, 0.3)',
                                  transition: 'all 0.3s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  position: 'relative',
                                  zIndex: 10
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)';
                                  e.currentTarget.style.boxShadow = '0 6px 12px rgba(245, 158, 11, 0.4)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.boxShadow = '0 4px 6px rgba(245, 158, 11, 0.3)';
                                }}
                              >
                                ✓ Approve
                              </button>
                            )}

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                console.log('Reject clicked for request:', request.id);
                                handleRequestAction(request, 'reject');
                              }}
                              style={{
                                padding: '10px 20px',
                                background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '10px',
                                fontSize: '13px',
                                cursor: 'pointer',
                                fontWeight: '600',
                                boxShadow: '0 4px 6px rgba(220, 38, 38, 0.3)',
                                transition: 'all 0.3s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                position: 'relative',
                                zIndex: 10
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 6px 12px rgba(220, 38, 38, 0.4)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 4px 6px rgba(220, 38, 38, 0.3)';
                              }}
                            >
                              ✕ Reject
                            </button>

                            {request.status === 'in_progress' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  console.log('Complete clicked for request:', request.id);
                                  handleRequestAction(request, 'complete');
                                }}
                                style={{
                                  padding: '10px 20px',
                                  background: 'linear-gradient(135deg, #16a34a, #15803d)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '10px',
                                  fontSize: '13px',
                                  cursor: 'pointer',
                                  fontWeight: '600',
                                  boxShadow: '0 4px 6px rgba(22, 163, 74, 0.3)',
                                  transition: 'all 0.3s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  position: 'relative',
                                  zIndex: 10
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)';
                                  e.currentTarget.style.boxShadow = '0 6px 12px rgba(22, 163, 74, 0.4)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.boxShadow = '0 4px 6px rgba(22, 163, 74, 0.3)';
                                }}
                              >
                                ✓ Complete
                              </button>
                            )}
                          </div>
                        ) : (
                          <div style={{
                            marginTop: '12px',
                            padding: '8px 12px',
                            background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: '#64748b',
                            fontWeight: '500',
                            border: '1px solid #e2e8f0'
                          }}>
                            {request.resolved_by ? `✓ Handled by ${request.resolved_by}` : '✓ Request completed'}
                          </div>
                        )}
                      </UpdateItem>
                    ))
                  )}
                </UpdatesList>
              </UpdatesModalBody>
            </UpdatesModalContent>
          </UpdatesModalOverlay>
        )}

        {/* Bounce Requests Modal */}
        {showBounceRequestsModal && (
          <UpdatesModalOverlay onClick={(e) => e.target === e.currentTarget && setShowBounceRequestsModal(false)}>
            <UpdatesModalContent>
              <UpdatesModalHeader>
                <h2>
                  <div className="icon">
                    <Database size={22} />
                  </div>
                  Bounce Requests
                </h2>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', position: 'relative', zIndex: 1 }}>
                  <button
                    onClick={fetchRequests}
                    disabled={loadingRequests}
                    style={{
                      width: '44px',
                      height: '44px',
                      border: 'none',
                      background: 'rgba(255, 255, 255, 0.15)',
                      borderRadius: '10px',
                      cursor: loadingRequests ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.3s ease',
                      opacity: loadingRequests ? 0.7 : 1
                    }}
                    onMouseEnter={(e) => {
                      if (!loadingRequests) {
                        e.target.style.background = 'rgba(255, 255, 255, 0.25)';
                        e.target.style.transform = 'scale(1.05)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.15)';
                      e.target.style.transform = 'scale(1)';
                    }}
                    title="Refresh requests"
                  >
                    <RotateCw
                      size={20}
                      color="white"
                      style={{
                        animation: loadingRequests ? 'spin 1s linear infinite' : 'none'
                      }}
                    />
                  </button>
                  <button
                    onClick={() => setShowBounceRequestsModal(false)}
                    style={{
                      width: '44px',
                      height: '44px',
                      border: 'none',
                      background: 'rgba(255, 255, 255, 0.15)',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.25)';
                      e.target.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(255, 255, 255, 0.15)';
                      e.target.style.transform = 'scale(1)';
                    }}
                    title="Close modal"
                  >
                    <X size={22} color="white" />
                  </button>
                </div>
              </UpdatesModalHeader>

              <UpdatesModalBody>
                <UpdatesList>
                  {loadingRequests ? (
                    <div style={{ textAlign: 'center', padding: '40px' }}>
                      <RotateCw
                        size={24}
                        style={{
                          animation: 'spin 1s linear infinite',
                          marginBottom: '16px'
                        }}
                      />
                      <p>Loading requests...</p>
                    </div>
                  ) : bounceRequests.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px' }}>
                      <Database size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
                      <p>No bounce requests found</p>
                    </div>
                  ) : (
                    bounceRequests.map(request => (
                      <UpdateItem key={request.id} priority={request.priority}>
                        <div className="update-header">
                          <div className="update-meta">
                            <span className="client-name">{request.user_name || `${request.user_first_name} ${request.user_last_name}`}</span>
                            <span className="instance-name">{request.user_email}</span>
                            <span className="timestamp">
                              {new Date(request.created_at).toLocaleString()}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div className="update-type">
                              <span
                                className="type-badge"
                                style={{
                                  background: request.status === 'completed' ? '#16a34a' :
                                            request.status === 'in_progress' ? '#2563eb' :
                                            request.status === 'rejected' ? '#dc2626' : '#ca8a04',
                                  color: 'white'
                                }}
                              >
                                {request.status?.toUpperCase().replace('_', ' ') || 'PENDING'}
                              </span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                console.log('Dismiss button clicked for request:', request.id, 'status:', request.status);
                                handleDismissRequest(request.id, e, request.status);
                              }}
                              disabled={dismissingRequestId === request.id || (request.status !== 'completed' && request.status !== 'rejected')}
                              style={{
                                background: dismissingRequestId === request.id
                                  ? '#e2e8f0'
                                  : (request.status !== 'completed' && request.status !== 'rejected')
                                    ? '#f8fafc'
                                    : 'rgba(0, 0, 0, 0.03)',
                                border: '1px solid rgba(0, 0, 0, 0.08)',
                                color: dismissingRequestId === request.id
                                  ? '#64748b'
                                  : (request.status !== 'completed' && request.status !== 'rejected')
                                    ? '#cbd5e1'
                                    : '#94a3b8',
                                cursor: dismissingRequestId === request.id || (request.status !== 'completed' && request.status !== 'rejected')
                                  ? 'not-allowed'
                                  : 'pointer',
                                padding: '6px',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.3s ease',
                                pointerEvents: 'all',
                                opacity: dismissingRequestId === request.id || (request.status !== 'completed' && request.status !== 'rejected') ? 0.4 : 1
                              }}
                              onMouseEnter={(e) => {
                                if (dismissingRequestId !== request.id && (request.status === 'completed' || request.status === 'rejected')) {
                                  e.currentTarget.style.background = 'linear-gradient(135deg, #fecaca, #fca5a5)';
                                  e.currentTarget.style.color = '#991b1b';
                                  e.currentTarget.style.borderColor = '#dc2626';
                                  e.currentTarget.style.transform = 'scale(1.05)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (dismissingRequestId !== request.id && (request.status === 'completed' || request.status === 'rejected')) {
                                  e.currentTarget.style.background = 'rgba(0, 0, 0, 0.03)';
                                  e.currentTarget.style.color = '#94a3b8';
                                  e.currentTarget.style.borderColor = 'rgba(0, 0, 0, 0.08)';
                                  e.currentTarget.style.transform = 'scale(1)';
                                }
                              }}
                              title={
                                dismissingRequestId === request.id
                                  ? "Dismissing..."
                                  : (request.status !== 'completed' && request.status !== 'rejected')
                                    ? "Request incomplete - Only completed or rejected requests can be dismissed"
                                    : "Dismiss this request"
                              }
                            >
                              {dismissingRequestId === request.id ? (
                                <RotateCw size={16} style={{ pointerEvents: 'none', animation: 'spin 1s linear infinite' }} />
                              ) : (
                                <X size={16} style={{ pointerEvents: 'none' }} />
                              )}
                            </button>
                          </div>
                        </div>
                        <h4 className="request-title">{request.title}</h4>

                        {/* Request Details */}
                        <div style={{
                          marginTop: '8px',
                          padding: '12px',
                          background: '#f8fafc',
                          borderRadius: '6px',
                          border: '1px solid #e2e8f0'
                        }}>
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'auto 1fr',
                            gap: '8px 16px',
                            fontSize: '13px'
                          }}>
                            {/* Service Type */}
                            {request.request_type && (
                              <>
                                <div style={{ fontWeight: '600', color: '#374151' }}>Service Type:</div>
                                <div style={{ color: '#6b7280' }}>
                                  {request.request_type === 'forms' && '🔧 Forms Server Listener'}
                                  {request.request_type === 'application' && '🏢 EBS Application'}
                                  {request.request_type === 'database' && '🗄️ Oracle Database'}
                                  {request.request_type === 'concurrent_manager' && '⚙️ Concurrent Manager'}
                                  {request.request_type === 'http_server' && '🌐 Oacore services'}
                                  {request.request_type === 'http_server_process_manager' && '🔄 HTTP Server Process Manager (OPMN)'}
                                  {!['forms', 'application', 'database', 'concurrent_manager', 'http_server', 'http_server_process_manager'].includes(request.request_type) && request.request_type}
                                </div>
                              </>
                            )}

                            {/* Database Instance */}
                            <div style={{ fontWeight: '600', color: '#374151' }}>Database:</div>
                            <div style={{ color: '#6b7280' }}>
                              {request.description?.includes('Database: ')
                                ? request.description.split('Database: ')[1]?.split(' ')[0]?.split('\n')[0] || 'Unknown'
                                : 'Not specified'
                              }
                            </div>
                          </div>
                        </div>

                        <div className="request-type" style={{
                          marginTop: '8px',
                          fontSize: '12px',
                          color: '#6b7280',
                          textTransform: 'uppercase',
                          fontWeight: '500'
                        }}>
                          {request.request_type?.replace('_', ' ')} Request
                        </div>

                        {/* Action Buttons */}
                        {request.status === 'pending' || request.status === 'in_progress' ? (
                          <div style={{
                            marginTop: '16px',
                            display: 'flex',
                            gap: '10px',
                            justifyContent: 'flex-end'
                          }}>
                            {request.status === 'pending' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  console.log('Approve clicked for request:', request.id);
                                  handleRequestAction(request, 'accept');
                                }}
                                style={{
                                  padding: '10px 20px',
                                  background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '10px',
                                  fontSize: '13px',
                                  cursor: 'pointer',
                                  fontWeight: '600',
                                  boxShadow: '0 4px 6px rgba(59, 130, 246, 0.3)',
                                  transition: 'all 0.3s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  position: 'relative',
                                  zIndex: 10
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)';
                                  e.currentTarget.style.boxShadow = '0 6px 12px rgba(59, 130, 246, 0.4)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.boxShadow = '0 4px 6px rgba(59, 130, 246, 0.3)';
                                }}
                              >
                                ✓ Approve
                              </button>
                            )}

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                console.log('Reject clicked for request:', request.id);
                                handleRequestAction(request, 'reject');
                              }}
                              style={{
                                padding: '10px 20px',
                                background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '10px',
                                fontSize: '13px',
                                cursor: 'pointer',
                                fontWeight: '600',
                                boxShadow: '0 4px 6px rgba(220, 38, 38, 0.3)',
                                transition: 'all 0.3s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                position: 'relative',
                                zIndex: 10
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 6px 12px rgba(220, 38, 38, 0.4)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 4px 6px rgba(220, 38, 38, 0.3)';
                              }}
                            >
                              ✕ Reject
                            </button>

                            {request.status === 'in_progress' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  console.log('Complete clicked for request:', request.id);
                                  handleRequestAction(request, 'complete');
                                }}
                                style={{
                                  padding: '10px 20px',
                                  background: 'linear-gradient(135deg, #16a34a, #15803d)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '10px',
                                  fontSize: '13px',
                                  cursor: 'pointer',
                                  fontWeight: '600',
                                  boxShadow: '0 4px 6px rgba(22, 163, 74, 0.3)',
                                  transition: 'all 0.3s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  position: 'relative',
                                  zIndex: 10
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-2px)';
                                  e.currentTarget.style.boxShadow = '0 6px 12px rgba(22, 163, 74, 0.4)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.boxShadow = '0 4px 6px rgba(22, 163, 74, 0.3)';
                                }}
                              >
                                ✓ Complete
                              </button>
                            )}
                          </div>
                        ) : (
                          <div style={{
                            marginTop: '12px',
                            padding: '8px 12px',
                            background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: '#64748b',
                            fontWeight: '500',
                            border: '1px solid #e2e8f0'
                          }}>
                            {request.resolved_by ? `✓ Handled by ${request.resolved_by}` : '✓ Request completed'}
                          </div>
                        )}
                      </UpdateItem>
                    ))
                  )}
                </UpdatesList>
              </UpdatesModalBody>
            </UpdatesModalContent>
          </UpdatesModalOverlay>
        )}

        {/* Action Confirmation Modal */}
        {showActionModal && (
          <UpdatesModalOverlay onClick={(e) => e.target === e.currentTarget && setShowActionModal(false)}>
            <UpdatesModalContent style={{ maxWidth: '500px' }}>
              <UpdatesModalHeader>
                <h2>
                  <div className="icon">
                    <User size={22} />
                  </div>
                  Confirm Action
                </h2>
                <button
                  onClick={() => setShowActionModal(false)}
                  style={{
                    width: '44px',
                    height: '44px',
                    border: 'none',
                    background: 'rgba(255, 255, 255, 0.15)',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.3s ease',
                    position: 'relative',
                    zIndex: 1
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = 'rgba(255, 255, 255, 0.25)';
                    e.target.style.transform = 'scale(1.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'rgba(255, 255, 255, 0.15)';
                    e.target.style.transform = 'scale(1)';
                  }}
                  title="Close modal"
                >
                  <X size={22} color="white" />
                </button>
              </UpdatesModalHeader>
              
              <UpdatesModalBody>
                <div style={{ padding: '24px' }}>
                  <h3 style={{
                    marginBottom: '20px',
                    fontSize: '20px',
                    fontWeight: '700',
                    color: '#1e293b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}>
                    {actionType === 'accept' && '✓ Approve Request'}
                    {actionType === 'reject' && '✕ Reject Request'}
                    {actionType === 'complete' && '✓ Complete Request'}
                  </h3>

                  <p style={{
                    marginBottom: '24px',
                    color: '#64748b',
                    fontSize: '15px',
                    lineHeight: '1.6'
                  }}>
                    Are you sure you want to {actionType === 'accept' ? 'approve' : actionType} this request? This action will be recorded.
                  </p>

                  <div style={{
                    marginBottom: '20px',
                    padding: '16px',
                    background: 'linear-gradient(135deg, #fffbeb, #fef3c7)',
                    borderRadius: '12px',
                    border: '2px solid #fbbf24'
                  }}>
                    <div style={{
                      fontWeight: '600',
                      color: '#78350f',
                      marginBottom: '8px',
                      fontSize: '13px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      Request Details
                    </div>
                    <div style={{
                      color: '#92400e',
                      fontSize: '15px',
                      fontWeight: '600',
                      marginBottom: '12px'
                    }}>
                      {selectedRequest?.title}
                    </div>
                    <div style={{
                      color: '#92400e',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}>
                      <span style={{ fontWeight: '600' }}>Requested by:</span>
                      {selectedRequest?.user_first_name} {selectedRequest?.user_last_name}
                      <span style={{
                        padding: '2px 8px',
                        background: 'rgba(120, 53, 15, 0.1)',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: '500'
                      }}>
                        {selectedRequest?.user_email}
                      </span>
                    </div>
                  </div>

                  <div style={{ marginBottom: '24px' }}>
                    <label style={{
                      display: 'block',
                      marginBottom: '10px',
                      fontWeight: '600',
                      color: '#1e293b',
                      fontSize: '14px'
                    }}>
                      📝 Notes (optional)
                    </label>
                    <textarea
                      value={actionNotes}
                      onChange={(e) => setActionNotes(e.target.value)}
                      placeholder={`Add notes about ${actionType === 'accept' ? 'approval' : actionType === 'reject' ? 'rejection' : 'completion'}...`}
                      rows={3}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: '2px solid #e2e8f0',
                        borderRadius: '10px',
                        fontSize: '14px',
                        resize: 'vertical',
                        fontFamily: 'inherit',
                        transition: 'all 0.2s ease',
                        outline: 'none'
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#f59e0b'}
                      onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                    />
                  </div>

                  {/* Real-time Progress Display */}
                  {bounceProgress && (
                    <div style={{
                      marginBottom: '24px',
                      padding: '20px',
                      background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                      borderRadius: '12px',
                      border: '2px solid #3b82f6'
                    }}>
                      <div style={{
                        fontWeight: '600',
                        color: '#1e40af',
                        marginBottom: '12px',
                        fontSize: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <div style={{
                          width: '8px',
                          height: '8px',
                          background: '#3b82f6',
                          borderRadius: '50%',
                          animation: 'pulse 1.5s ease-in-out infinite'
                        }} />
                        ⚙️ Bounce Operation in Progress
                      </div>

                      {/* Progress Bar */}
                      <div style={{
                        width: '100%',
                        height: '8px',
                        background: '#dbeafe',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        marginBottom: '12px'
                      }}>
                        <div style={{
                          width: `${bounceProgress.percentage || 0}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #3b82f6, #2563eb)',
                          borderRadius: '10px',
                          transition: 'width 0.3s ease'
                        }} />
                      </div>

                      {/* Progress Message */}
                      <div style={{
                        color: '#1e40af',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <span style={{
                          padding: '4px 10px',
                          background: 'rgba(59, 130, 246, 0.1)',
                          borderRadius: '6px',
                          fontSize: '13px',
                          fontWeight: '600'
                        }}>
                          {bounceProgress.percentage}%
                        </span>
                        {bounceProgress.message}
                      </div>

                      {/* Step indicator */}
                      <div style={{
                        marginTop: '8px',
                        color: '#60a5fa',
                        fontSize: '12px',
                        fontStyle: 'italic'
                      }}>
                        Step {bounceProgress.step}/15
                      </div>
                    </div>
                  )}

                  <div style={{
                    display: 'flex',
                    gap: '12px',
                    justifyContent: 'flex-end'
                  }}>
                    <button
                      onClick={() => setShowActionModal(false)}
                      disabled={processingAction}
                      style={{
                        padding: '12px 24px',
                        background: 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
                        color: '#475569',
                        border: '2px solid #cbd5e1',
                        borderRadius: '10px',
                        cursor: processingAction ? 'not-allowed' : 'pointer',
                        opacity: processingAction ? 0.5 : 1,
                        fontWeight: '600',
                        fontSize: '14px',
                        transition: 'all 0.3s ease'
                      }}
                      onMouseEnter={(e) => !processingAction && (e.target.style.background = 'linear-gradient(135deg, #e2e8f0, #cbd5e1)')}
                      onMouseLeave={(e) => !processingAction && (e.target.style.background = 'linear-gradient(135deg, #f1f5f9, #e2e8f0)')}
                    >
                      Cancel
                    </button>

                    <button
                      onClick={executeRequestAction}
                      disabled={processingAction}
                      style={{
                        padding: '12px 24px',
                        background: actionType === 'reject'
                          ? 'linear-gradient(135deg, #dc2626, #b91c1c)'
                          : actionType === 'complete'
                            ? 'linear-gradient(135deg, #16a34a, #15803d)'
                            : 'linear-gradient(135deg, #f59e0b, #d97706)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '10px',
                        cursor: processingAction ? 'not-allowed' : 'pointer',
                        opacity: processingAction ? 0.7 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontWeight: '600',
                        fontSize: '14px',
                        boxShadow: actionType === 'reject'
                          ? '0 4px 6px rgba(220, 38, 38, 0.3)'
                          : actionType === 'complete'
                            ? '0 4px 6px rgba(22, 163, 74, 0.3)'
                            : '0 4px 6px rgba(245, 158, 11, 0.3)',
                        transition: 'all 0.3s ease'
                      }}
                      onMouseEnter={(e) => !processingAction && (e.target.style.transform = 'translateY(-2px)')}
                      onMouseLeave={(e) => !processingAction && (e.target.style.transform = 'translateY(0)')}
                    >
                      {processingAction && (
                        <RotateCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                      )}
                      {actionType === 'accept' && '✓ Approve'}
                      {actionType === 'reject' && '✕ Reject'}
                      {actionType === 'complete' && '✓ Complete'}
                    </button>
                  </div>
                </div>
              </UpdatesModalBody>
            </UpdatesModalContent>
          </UpdatesModalOverlay>
        )}

        {/* Manual Bounce Modal - Stop and Start */}
        {showManualBounceModal && (
          <UpdatesModalOverlay onClick={(e) => e.target === e.currentTarget && !processingAction && setShowManualBounceModal(false)}>
            <UpdatesModalContent style={{ maxWidth: '900px', width: '90%' }}>
              <UpdatesModalHeader>
                <h2>
                  <div className="icon">
                    <User size={22} />
                  </div>
                  Manual Service Bounce Control
                </h2>
                <button
                  onClick={() => {
                    if (!processingAction) {
                      setShowManualBounceModal(false);
                      // Don't clear manualBounceStep or processCheckResult - preserve state for reopening
                      setBounceProgress(null);
                    }
                  }}
                  disabled={processingAction}
                  style={{
                    width: '44px',
                    height: '44px',
                    border: 'none',
                    background: 'rgba(255, 255, 255, 0.15)',
                    borderRadius: '10px',
                    cursor: processingAction ? 'not-allowed' : 'pointer',
                    opacity: processingAction ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.3s ease',
                    position: 'relative',
                    zIndex: 1
                  }}
                  onMouseEnter={(e) => {
                    if (!processingAction) {
                      e.target.style.background = 'rgba(255, 255, 255, 0.25)';
                      e.target.style.transform = 'scale(1.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!processingAction) {
                      e.target.style.background = 'rgba(255, 255, 255, 0.15)';
                      e.target.style.transform = 'scale(1)';
                    }
                  }}
                  title="Close modal"
                >
                  <X size={22} color="white" />
                </button>
              </UpdatesModalHeader>

              <UpdatesModalBody>
                <div style={{ padding: '24px' }}>
                  <h3 style={{
                    marginBottom: '20px',
                    fontSize: '20px',
                    fontWeight: '700',
                    color: '#1e293b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}>
                    ⚙️ {getServiceName(selectedRequest?.request_type)} Bounce
                  </h3>

                  <p style={{
                    marginBottom: '24px',
                    color: '#64748b',
                    fontSize: '15px',
                    lineHeight: '1.6'
                  }}>
                    {selectedRequest?.request_type === 'database' ? (
                      <>
                        Manually control the 4-step database bounce process: <strong>1) Stop Application</strong> → <strong>2) Stop Database</strong> → <strong>3) Start Database</strong> → <strong>4) Start Application</strong>. You can verify at each step before proceeding.
                      </>
                    ) : (
                      <>
                        Manually control the service bounce process. Click <strong>Stop</strong> to stop the service, then click <strong>Start</strong> to restart it.
                      </>
                    )}
                  </p>

                  <div style={{
                    marginBottom: '20px',
                    padding: '16px',
                    background: 'linear-gradient(135deg, #fffbeb, #fef3c7)',
                    borderRadius: '12px',
                    border: '2px solid #fbbf24'
                  }}>
                    <div style={{
                      fontWeight: '600',
                      color: '#78350f',
                      marginBottom: '8px',
                      fontSize: '13px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      Request Details
                    </div>
                    <div style={{
                      color: '#92400e',
                      fontSize: '15px',
                      fontWeight: '600',
                      marginBottom: '12px'
                    }}>
                      {selectedRequest?.title}
                    </div>
                    <div style={{
                      color: '#92400e',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}>
                      <span style={{ fontWeight: '600' }}>Requested by:</span>
                      {selectedRequest?.user_first_name} {selectedRequest?.user_last_name}
                      <span style={{
                        padding: '2px 8px',
                        background: 'rgba(120, 53, 15, 0.1)',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: '500'
                      }}>
                        {selectedRequest?.user_email}
                      </span>
                    </div>
                  </div>

                  {/* Real-time Progress Display */}
                  {bounceProgress && (
                    <div style={{
                      marginBottom: '24px',
                      padding: '20px',
                      background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                      borderRadius: '12px',
                      border: '2px solid #3b82f6'
                    }}>
                      <div style={{
                        fontWeight: '600',
                        color: '#1e40af',
                        marginBottom: '12px',
                        fontSize: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <div style={{
                          width: '8px',
                          height: '8px',
                          background: '#3b82f6',
                          borderRadius: '50%',
                          animation: 'pulse 1.5s ease-in-out infinite'
                        }} />
                        ⚙️ Operation in Progress
                      </div>

                      {/* Progress Bar */}
                      <div style={{
                        width: '100%',
                        height: '8px',
                        background: '#dbeafe',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        marginBottom: '12px'
                      }}>
                        <div style={{
                          width: `${bounceProgress.percentage || 0}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #3b82f6, #2563eb)',
                          borderRadius: '10px',
                          transition: 'width 0.3s ease'
                        }} />
                      </div>

                      {/* Progress Message */}
                      <div style={{
                        color: '#1e40af',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <span style={{
                          padding: '4px 10px',
                          background: 'rgba(59, 130, 246, 0.1)',
                          borderRadius: '6px',
                          fontSize: '13px',
                          fontWeight: '600'
                        }}>
                          {bounceProgress.percentage}%
                        </span>
                        {bounceProgress.message}
                      </div>

                      {/* Step indicator */}
                      <div style={{
                        marginTop: '8px',
                        color: '#60a5fa',
                        fontSize: '12px',
                        fontStyle: 'italic'
                      }}>
                        Step {bounceProgress.step}/10
                      </div>
                    </div>
                  )}

                  {/* Status indicator */}
                  {manualBounceStep && (
                    <div style={{
                      marginBottom: '24px',
                      padding: '16px',
                      background:
                        (manualBounceStep === 'stopped' || manualBounceStep === 'app_stopped' || manualBounceStep === 'db_stopped')
                        ? 'linear-gradient(135deg, #fee2e2, #fecaca)'
                        : 'linear-gradient(135deg, #d1fae5, #a7f3d0)',
                      borderRadius: '12px',
                      border:
                        (manualBounceStep === 'stopped' || manualBounceStep === 'app_stopped' || manualBounceStep === 'db_stopped')
                        ? '2px solid #ef4444'
                        : '2px solid #10b981',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px'
                    }}>
                      <div style={{
                        fontSize: '24px'
                      }}>
                        {(manualBounceStep === 'stopped' || manualBounceStep === 'app_stopped' || manualBounceStep === 'db_stopped') ? '🛑' : '✅'}
                      </div>
                      <div>
                        <div style={{
                          fontWeight: '600',
                          color: (manualBounceStep === 'stopped' || manualBounceStep === 'app_stopped' || manualBounceStep === 'db_stopped') ? '#991b1b' : '#065f46',
                          fontSize: '14px',
                          marginBottom: '4px'
                        }}>
                          {manualBounceStep === 'app_stopped' ? 'Step 1 Complete: Application Stopped' :
                           manualBounceStep === 'db_stopped' ? 'Step 2 Complete: Database Stopped' :
                           manualBounceStep === 'db_started' ? 'Step 3 Complete: Database Started' :
                           manualBounceStep === 'stopped' ? 'Service Stopped Successfully' :
                           'Service Started Successfully'}
                        </div>
                        <div style={{
                          color: (manualBounceStep === 'stopped' || manualBounceStep === 'app_stopped' || manualBounceStep === 'db_stopped') ? '#b91c1c' : '#047857',
                          fontSize: '13px'
                        }}>
                          {manualBounceStep === 'app_stopped' ? 'Ready to stop database.' :
                           manualBounceStep === 'db_stopped' ? 'Ready to start database.' :
                           manualBounceStep === 'db_started' ? 'Ready to start application.' :
                           manualBounceStep === 'stopped' ? 'You can now start the service when ready.' :
                           'Bounce operation completed!'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Check Processes Section - Only show when stopped */}
                  {manualBounceStep === 'stopped' && (
                    <div style={{
                      marginBottom: '24px',
                      padding: '20px',
                      background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                      borderRadius: '12px',
                      border: '2px solid #3b82f6'
                    }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: processCheckResult ? '20px' : '0'
                      }}>
                        <div style={{
                          fontWeight: '600',
                          color: '#1e40af',
                          fontSize: '15px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          🔍 Verify All Processes Stopped
                        </div>
                        <button
                          onClick={checkPendingProcesses}
                          disabled={checkingProcesses}
                          style={{
                            padding: '10px 20px',
                            background: checkingProcesses
                              ? 'linear-gradient(135deg, #9ca3af, #6b7280)'
                              : 'linear-gradient(135deg, #3b82f6, #2563eb)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: checkingProcesses ? 'not-allowed' : 'pointer',
                            fontWeight: '600',
                            fontSize: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            transition: 'all 0.3s ease',
                            boxShadow: '0 2px 4px rgba(59, 130, 246, 0.2)'
                          }}
                          onMouseEnter={(e) => {
                            if (!checkingProcesses) {
                              e.target.style.transform = 'translateY(-2px)';
                              e.target.style.boxShadow = '0 4px 8px rgba(59, 130, 246, 0.3)';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!checkingProcesses) {
                              e.target.style.transform = 'translateY(0)';
                              e.target.style.boxShadow = '0 2px 4px rgba(59, 130, 246, 0.2)';
                            }
                          }}
                        >
                          {checkingProcesses && (
                            <RotateCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                          )}
                          {checkingProcesses ? 'Checking...' : 'Check Processes'}
                        </button>
                      </div>

                      {/* Process Check Results */}
                      {processCheckResult && (
                        <div style={{
                          marginTop: '16px'
                        }}>
                          {/* Status Summary */}
                          <div style={{
                            padding: '16px',
                            background: processCheckResult.count === 0
                              ? 'linear-gradient(135deg, #d1fae5, #a7f3d0)'
                              : 'linear-gradient(135deg, #fee2e2, #fecaca)',
                            borderRadius: '10px',
                            border: processCheckResult.count === 0
                              ? '2px solid #10b981'
                              : '2px solid #ef4444',
                            marginBottom: '16px',
                            position: 'relative'
                          }}>
                            {/* Minimize/Expand button */}
                            <button
                              onClick={() => setProcessCheckMinimized(!processCheckMinimized)}
                              style={{
                                position: 'absolute',
                                top: '12px',
                                right: '12px',
                                width: '28px',
                                height: '28px',
                                borderRadius: '6px',
                                border: 'none',
                                background: 'rgba(0, 0, 0, 0.1)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.2s ease',
                                color: processCheckResult.count === 0 ? '#065f46' : '#991b1b'
                              }}
                              onMouseEnter={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.2)';
                                e.target.style.transform = 'scale(1.1)';
                              }}
                              onMouseLeave={(e) => {
                                e.target.style.background = 'rgba(0, 0, 0, 0.1)';
                                e.target.style.transform = 'scale(1)';
                              }}
                              title={processCheckMinimized ? "Expand process check results" : "Minimize process check results"}
                            >
                              {processCheckMinimized ? '▼' : '▲'}
                            </button>

                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '12px',
                              paddingRight: '32px'
                            }}>
                              <span style={{ fontSize: '24px' }}>
                                {processCheckResult.count === 0 ? '✅' : '⚠️'}
                              </span>
                              <div style={{ flex: 1 }}>
                                <div style={{
                                  fontWeight: '700',
                                  color: processCheckResult.count === 0 ? '#065f46' : '#991b1b',
                                  fontSize: '15px',
                                  marginBottom: '4px'
                                }}>
                                  {processCheckResult.count === 0
                                    ? 'All processes stopped - Safe to start'
                                    : `${processCheckResult.count} process(es) still running`}
                                </div>
                                <div style={{
                                  fontSize: '12px',
                                  color: processCheckResult.count === 0 ? '#047857' : '#b91c1c',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px'
                                }}>
                                  <span>Checked at {processCheckResult.timestamp}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Command Output - Only show when not minimized */}
                          {!processCheckMinimized && (
                            <div style={{
                              background: '#ffffff',
                              borderRadius: '10px',
                              border: '2px solid #e2e8f0',
                              overflow: 'hidden'
                            }}>
                            <div style={{
                              padding: '12px 16px',
                              background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)',
                              borderBottom: '1px solid #e2e8f0',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between'
                            }}>
                              <span style={{
                                fontWeight: '600',
                                color: '#475569',
                                fontSize: '13px',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                              }}>
                                📋 Command Output
                              </span>
                              <span style={{
                                fontSize: '11px',
                                color: '#94a3b8',
                                fontFamily: 'monospace'
                              }}>
                                ps uxww (full width)
                              </span>
                            </div>
                            <div style={{
                              padding: '16px',
                              fontSize: '11px',
                              fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                              color: '#1e293b',
                              maxHeight: '500px',
                              overflowY: 'auto',
                              overflowX: 'auto',
                              whiteSpace: 'pre',
                              lineHeight: '1.5',
                              background: '#fafafa'
                            }}>
                              {processCheckResult.output || 'No output returned'}
                            </div>
                          </div>
                          )}
                        </div>
                      )}

                      {/* Force Kill Button - Only show when processes are still running */}
                      {processCheckResult && processCheckResult.count > 0 && (
                        <div style={{
                          marginTop: '16px',
                          padding: '16px',
                          background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
                          borderRadius: '10px',
                          border: '2px solid #f59e0b'
                        }}>
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '16px'
                          }}>
                            <div>
                              <div style={{
                                fontWeight: '600',
                                color: '#92400e',
                                fontSize: '14px',
                                marginBottom: '4px'
                              }}>
                                ⚠️ Processes Still Running
                              </div>
                              <div style={{
                                fontSize: '12px',
                                color: '#b45309',
                                lineHeight: '1.5'
                              }}>
                                If processes won't stop gracefully, you can force kill them.
                                <br/>
                                <strong>Warning:</strong> This uses kill -9 and may cause data corruption.
                              </div>
                            </div>
                            <button
                              onClick={forceKillProcesses}
                              disabled={killingProcesses}
                              style={{
                                padding: '12px 24px',
                                background: killingProcesses
                                  ? 'linear-gradient(135deg, #9ca3af, #6b7280)'
                                  : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: killingProcesses ? 'not-allowed' : 'pointer',
                                fontWeight: '700',
                                fontSize: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                transition: 'all 0.3s ease',
                                boxShadow: '0 4px 6px rgba(220, 38, 38, 0.3)',
                                whiteSpace: 'nowrap'
                              }}
                              onMouseEnter={(e) => {
                                if (!killingProcesses) {
                                  e.target.style.transform = 'translateY(-2px)';
                                  e.target.style.boxShadow = '0 6px 10px rgba(220, 38, 38, 0.4)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!killingProcesses) {
                                  e.target.style.transform = 'translateY(0)';
                                  e.target.style.boxShadow = '0 4px 6px rgba(220, 38, 38, 0.3)';
                                }
                              }}
                            >
                              {killingProcesses ? (
                                <>
                                  <RotateCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                                  Killing...
                                </>
                              ) : (
                                <>
                                  🔪 Force Kill
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Control Buttons */}
                  {selectedRequest?.request_type === 'database' ? (
                    /* 4-Step Database Bounce Buttons */
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}>
                      {/* Step indicators */}
                      <div style={{
                        display: 'flex',
                        gap: '8px',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '8px'
                      }}>
                        {['app_stopped', 'db_stopped', 'db_started', 'started'].map((step, index) => (
                          <div key={step} style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            <div style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: '50%',
                              background:
                                (step === 'app_stopped' && !manualBounceStep) ? 'linear-gradient(135deg, #3b82f6, #2563eb)' :
                                (step === 'db_stopped' && manualBounceStep === 'app_stopped') ? 'linear-gradient(135deg, #3b82f6, #2563eb)' :
                                (step === 'db_started' && manualBounceStep === 'db_stopped') ? 'linear-gradient(135deg, #3b82f6, #2563eb)' :
                                (step === 'started' && manualBounceStep === 'db_started') ? 'linear-gradient(135deg, #3b82f6, #2563eb)' :
                                (step === 'app_stopped' && manualBounceStep) ? 'linear-gradient(135deg, #10b981, #059669)' :
                                (step === 'db_stopped' && (manualBounceStep === 'db_stopped' || manualBounceStep === 'db_started' || manualBounceStep === 'started')) ? 'linear-gradient(135deg, #10b981, #059669)' :
                                (step === 'db_started' && (manualBounceStep === 'db_started' || manualBounceStep === 'started')) ? 'linear-gradient(135deg, #10b981, #059669)' :
                                (step === 'started' && manualBounceStep === 'started') ? 'linear-gradient(135deg, #10b981, #059669)' :
                                '#e5e7eb',
                              color:
                                (manualBounceStep === 'app_stopped' && step === 'app_stopped') ||
                                (manualBounceStep === 'db_stopped' && (step === 'app_stopped' || step === 'db_stopped')) ||
                                (manualBounceStep === 'db_started' && (step === 'app_stopped' || step === 'db_stopped' || step === 'db_started')) ||
                                (manualBounceStep === 'started' && step === 'started')
                                  ? 'white' : '#9ca3af',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '11px',
                              fontWeight: '700',
                              border: '2px solid',
                              borderColor:
                                (manualBounceStep === 'app_stopped' && step === 'app_stopped') ||
                                (manualBounceStep === 'db_stopped' && (step === 'app_stopped' || step === 'db_stopped')) ||
                                (manualBounceStep === 'db_started' && (step === 'app_stopped' || step === 'db_stopped' || step === 'db_started')) ||
                                (manualBounceStep === 'started' && step === 'started')
                                  ? 'transparent' : '#cbd5e1'
                            }}>
                              {index + 1}
                            </div>
                            {index < 3 && (
                              <div style={{
                                width: '30px',
                                height: '2px',
                                background:
                                  (manualBounceStep === 'db_stopped' && index === 0) ||
                                  (manualBounceStep === 'db_started' && index <= 1) ||
                                  (manualBounceStep === 'started' && index <= 2)
                                    ? 'linear-gradient(135deg, #10b981, #059669)' : '#e5e7eb'
                              }} />
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Buttons Row */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'auto 1fr 1fr 1fr 1fr',
                        gap: '12px',
                        alignItems: 'center'
                      }}>
                        {/* Cancel button */}
                        <button
                          onClick={() => {
                            if (!processingAction) {
                              setShowManualBounceModal(false);
                              setBounceProgress(null);
                            }
                          }}
                          disabled={processingAction}
                          style={{
                            padding: '12px 20px',
                            background: 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
                            color: '#475569',
                            border: '2px solid #cbd5e1',
                            borderRadius: '10px',
                            cursor: processingAction ? 'not-allowed' : 'pointer',
                            opacity: processingAction ? 0.5 : 1,
                            fontWeight: '600',
                            fontSize: '13px',
                            transition: 'all 0.3s ease',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          Cancel
                        </button>

                        {/* Step 1: Stop Application */}
                        <button
                          onClick={() => executeManualBounceAction('stop_app')}
                          disabled={processingAction || manualBounceStep}
                          style={{
                            padding: '12px 16px',
                            background: manualBounceStep
                              ? 'linear-gradient(135deg, #9ca3af, #6b7280)'
                              : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '10px',
                            cursor: (processingAction || manualBounceStep) ? 'not-allowed' : 'pointer',
                            opacity: (processingAction || manualBounceStep) ? 0.5 : 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: '600',
                            fontSize: '12px',
                            boxShadow: manualBounceStep ? 'none' : '0 4px 6px rgba(220, 38, 38, 0.3)',
                            transition: 'all 0.3s ease'
                          }}
                        >
                          <span style={{ fontSize: '16px' }}>🛑</span>
                          <span>Stop App</span>
                        </button>

                        {/* Step 2: Stop Database */}
                        <button
                          onClick={() => executeManualBounceAction('stop_db')}
                          disabled={processingAction || manualBounceStep !== 'app_stopped'}
                          style={{
                            padding: '12px 16px',
                            background: manualBounceStep === 'app_stopped'
                              ? 'linear-gradient(135deg, #dc2626, #b91c1c)'
                              : 'linear-gradient(135deg, #9ca3af, #6b7280)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '10px',
                            cursor: (processingAction || manualBounceStep !== 'app_stopped') ? 'not-allowed' : 'pointer',
                            opacity: (processingAction || manualBounceStep !== 'app_stopped') ? 0.5 : 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: '600',
                            fontSize: '12px',
                            boxShadow: manualBounceStep === 'app_stopped' ? '0 4px 6px rgba(220, 38, 38, 0.3)' : 'none',
                            transition: 'all 0.3s ease'
                          }}
                        >
                          <span style={{ fontSize: '16px' }}>💾</span>
                          <span>Stop DB</span>
                        </button>

                        {/* Step 3: Start Database */}
                        <button
                          onClick={() => executeManualBounceAction('start_db')}
                          disabled={processingAction || manualBounceStep !== 'db_stopped'}
                          style={{
                            padding: '12px 16px',
                            background: manualBounceStep === 'db_stopped'
                              ? 'linear-gradient(135deg, #16a34a, #15803d)'
                              : 'linear-gradient(135deg, #9ca3af, #6b7280)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '10px',
                            cursor: (processingAction || manualBounceStep !== 'db_stopped') ? 'not-allowed' : 'pointer',
                            opacity: (processingAction || manualBounceStep !== 'db_stopped') ? 0.5 : 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: '600',
                            fontSize: '12px',
                            boxShadow: manualBounceStep === 'db_stopped' ? '0 4px 6px rgba(22, 163, 74, 0.3)' : 'none',
                            transition: 'all 0.3s ease'
                          }}
                        >
                          <span style={{ fontSize: '16px' }}>🔄</span>
                          <span>Start DB</span>
                        </button>

                        {/* Step 4: Start Application */}
                        <button
                          onClick={() => executeManualBounceAction('start_app')}
                          disabled={processingAction || manualBounceStep !== 'db_started'}
                          style={{
                            padding: '12px 16px',
                            background: manualBounceStep === 'db_started'
                              ? 'linear-gradient(135deg, #16a34a, #15803d)'
                              : 'linear-gradient(135deg, #9ca3af, #6b7280)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '10px',
                            cursor: (processingAction || manualBounceStep !== 'db_started') ? 'not-allowed' : 'pointer',
                            opacity: (processingAction || manualBounceStep !== 'db_started') ? 0.5 : 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: '600',
                            fontSize: '12px',
                            boxShadow: manualBounceStep === 'db_started' ? '0 4px 6px rgba(22, 163, 74, 0.3)' : 'none',
                            transition: 'all 0.3s ease'
                          }}
                        >
                          <span style={{ fontSize: '16px' }}>▶️</span>
                          <span>Start App</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Original 2-Step Bounce Buttons for other services */
                    <div style={{
                      display: 'flex',
                      gap: '12px',
                      justifyContent: 'flex-end'
                    }}>
                      <button
                        onClick={() => {
                          if (!processingAction) {
                            setShowManualBounceModal(false);
                            setBounceProgress(null);
                          }
                        }}
                        disabled={processingAction}
                        style={{
                          padding: '12px 24px',
                          background: 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
                          color: '#475569',
                          border: '2px solid #cbd5e1',
                          borderRadius: '10px',
                          cursor: processingAction ? 'not-allowed' : 'pointer',
                          opacity: processingAction ? 0.5 : 1,
                          fontWeight: '600',
                          fontSize: '14px',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        Cancel
                      </button>

                      <button
                        onClick={() => executeManualBounceAction('stop')}
                        disabled={processingAction || manualBounceStep === 'stopped' || manualBounceStep === 'started'}
                        style={{
                          padding: '12px 24px',
                          background: (manualBounceStep === 'stopped' || manualBounceStep === 'started')
                            ? 'linear-gradient(135deg, #9ca3af, #6b7280)'
                            : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '10px',
                          cursor: (processingAction || manualBounceStep === 'stopped' || manualBounceStep === 'started') ? 'not-allowed' : 'pointer',
                          opacity: (processingAction || manualBounceStep === 'stopped' || manualBounceStep === 'started') ? 0.5 : 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontWeight: '600',
                          fontSize: '14px',
                          boxShadow: '0 4px 6px rgba(220, 38, 38, 0.3)',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        {processingAction && !manualBounceStep && (
                          <RotateCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                        )}
                        🛑 Stop Service
                      </button>

                      <button
                        onClick={() => executeManualBounceAction('start')}
                        disabled={processingAction || manualBounceStep !== 'stopped'}
                        style={{
                          padding: '12px 24px',
                          background: manualBounceStep === 'stopped'
                            ? 'linear-gradient(135deg, #16a34a, #15803d)'
                            : 'linear-gradient(135deg, #9ca3af, #6b7280)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '10px',
                          cursor: (processingAction || manualBounceStep !== 'stopped') ? 'not-allowed' : 'pointer',
                          opacity: (processingAction || manualBounceStep !== 'stopped') ? 0.5 : 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontWeight: '600',
                          fontSize: '14px',
                          boxShadow: manualBounceStep === 'stopped'
                            ? '0 4px 6px rgba(22, 163, 74, 0.3)'
                            : 'none',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        {processingAction && manualBounceStep === 'stopped' && (
                          <RotateCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                        )}
                        ▶️ Start Service
                      </button>
                    </div>
                  )}
                </div>
              </UpdatesModalBody>
            </UpdatesModalContent>
          </UpdatesModalOverlay>
        )}

        {/* Blocking Session Details Modal */}
        {selectedBlockingSession && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }} onClick={() => setSelectedBlockingSession(null)}>
            <div style={{
              background: 'white',
              borderRadius: '16px',
              padding: '24px',
              maxWidth: '700px',
              width: '100%',
              maxHeight: '80vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.25)',
              border: '1px solid #e5e7eb'
            }} onClick={(e) => e.stopPropagation()}>

              {/* Modal Header */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '20px',
                paddingBottom: '16px',
                borderBottom: '1px solid #f1f5f9'
              }}>
                <h3 style={{
                  color: '#111827',
                  fontSize: '18px',
                  fontWeight: '600',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ fontSize: '20px' }}>⚠️</span>
                  Blocking Session Details
                </h3>
                <button
                  onClick={() => setSelectedBlockingSession(null)}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f1f5f9';
                    e.target.style.borderColor = '#cbd5e1';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = '#f8fafc';
                    e.target.style.borderColor = '#e2e8f0';
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Blocker Session Details */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{
                  color: '#374151',
                  fontSize: '14px',
                  fontWeight: '600',
                  margin: '0 0 12px 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  👤 Blocker Session (SID: {selectedBlockingSession.blocker?.sid || selectedBlockingSession.blocker_sid})
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px'
                }}>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Username</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.blocker?.username || selectedBlockingSession.blocker_user || 'N/A'}
                    </div>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Machine</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.blocker?.machine || selectedBlockingSession.blocker_machine || 'N/A'}
                    </div>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Program</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.blocker?.program || selectedBlockingSession.blocker_program || 'N/A'}
                    </div>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Duration</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {Math.floor((selectedBlockingSession.wait_time_minutes || selectedBlockingSession.blocker?.last_call_et / 60 || 0))} minutes
                    </div>
                  </div>
                </div>
              </div>

              {/* Blocked Session Details */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{
                  color: '#374151',
                  fontSize: '14px',
                  fontWeight: '600',
                  margin: '0 0 12px 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  ⚠️ Blocked Session (SID: {selectedBlockingSession.blocked?.sid || selectedBlockingSession.blocked_sid})
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px'
                }}>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Username</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.blocked?.username || selectedBlockingSession.blocked_user || 'N/A'}
                    </div>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Machine</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.blocked?.machine || selectedBlockingSession.blocked_machine || 'N/A'}
                    </div>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Wait Event</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.wait_event || selectedBlockingSession.blocked?.wait_event || 'N/A'}
                    </div>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Status</div>
                    <div style={{ color: '#1f2937', fontSize: '14px', fontWeight: '600' }}>
                      {selectedBlockingSession.blocked?.status || 'ACTIVE'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '13px',
                color: '#dc2626'
              }}>
                <strong>Summary:</strong> Session {selectedBlockingSession.blocker?.sid || selectedBlockingSession.blocker_sid} is blocking session {selectedBlockingSession.blocked?.sid || selectedBlockingSession.blocked_sid} for {Math.floor((selectedBlockingSession.wait_time_minutes || selectedBlockingSession.blocker?.last_call_et / 60 || 0))} minutes.
              </div>
            </div>
          </div>
        )}

        {/* Alert Logs Modal - Identical to Developer version */}
        {showAlertLogsModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }} onClick={() => setShowAlertLogsModal(false)}>
            <div style={{
              background: 'white',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '700px',
              maxHeight: '90vh',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              animation: 'modalSlideIn 0.3s ease-out'
            }} onClick={e => e.stopPropagation()}>
              <div style={{
                padding: '20px 32px',
                borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
                background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
                borderRadius: '20px 20px 0 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: '0 6px 15px rgba(59, 130, 246, 0.25)'
                  }}>
                    <Activity size={18} />
                  </div>
                  <div>
                    <h2 style={{
                      margin: 0,
                      color: '#111827',
                      fontSize: '18px',
                      fontWeight: '700',
                      letterSpacing: '-0.01em'
                    }}>Oracle Alert Logs</h2>
                    <p style={{
                      margin: '2px 0 0 0',
                      color: '#6b7280',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}>
                      {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                        ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                        : 'Connect to a database to view alert logs'
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAlertLogsModal(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '8px',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6b7280',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f3f4f6';
                    e.target.style.color = '#111827';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'none';
                    e.target.style.color = '#6b7280';
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{
                padding: '20px 32px 16px',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}>
                {!showAlertLogsResults ? (
                  <>
                    <div style={{ marginBottom: '32px' }}>
                      <label style={{
                        display: 'block',
                        fontSize: '16px',
                        fontWeight: '700',
                        color: '#111827',
                        marginBottom: '12px',
                        letterSpacing: '-0.01em'
                      }}>
                        Lines to Fetch
                      </label>
                      <input
                        type="number"
                        value={alertLogsLines}
                        onChange={(e) => setAlertLogsLines(e.target.value)}
                        placeholder="Enter lines (1-10000)"
                        min="1"
                        max="10000"
                        style={{
                          width: '100%',
                          padding: '16px 20px',
                          border: '2px solid rgba(226, 232, 240, 0.6)',
                          borderRadius: '12px',
                          fontSize: '16px',
                          fontWeight: '500',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          outline: 'none',
                          background: 'rgba(248, 250, 252, 0.5)',
                          backdropFilter: 'blur(10px)'
                        }}
                        onFocus={(e) => {
                          e.target.style.borderColor = '#3b82f6';
                          e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)';
                          e.target.style.background = 'rgba(255, 255, 255, 0.8)';
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = 'rgba(226, 232, 240, 0.6)';
                          e.target.style.boxShadow = 'none';
                          e.target.style.background = 'rgba(248, 250, 252, 0.5)';
                        }}
                      />
                    </div>


                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <button
                        onClick={fetchAlertLogsFromServer}
                        disabled={alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0}
                        style={{
                          padding: '16px 32px',
                          border: 'none',
                          borderRadius: '12px',
                          background: alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0
                            ? '#9ca3af'
                            : 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                          color: 'white',
                          fontSize: '16px',
                          fontWeight: '700',
                          cursor: alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0
                            ? 'not-allowed'
                            : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          boxShadow: alertLogsLoading || !alertLogsLines || parseInt(alertLogsLines) <= 0
                            ? 'none'
                            : '0 8px 20px rgba(59, 130, 246, 0.3)',
                          minWidth: '180px',
                          justifyContent: 'center'
                        }}
                        onMouseEnter={(e) => {
                          if (!alertLogsLoading && alertLogsLines && parseInt(alertLogsLines) > 0) {
                            e.target.style.transform = 'translateY(-2px) scale(1.02)';
                            e.target.style.boxShadow = '0 12px 25px rgba(59, 130, 246, 0.4)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!alertLogsLoading && alertLogsLines && parseInt(alertLogsLines) > 0) {
                            e.target.style.transform = 'translateY(0) scale(1)';
                            e.target.style.boxShadow = '0 8px 20px rgba(59, 130, 246, 0.3)';
                          }
                        }}
                      >
                        {alertLogsLoading && (
                          <div style={{
                            width: '18px',
                            height: '18px',
                            border: '2px solid #ffffff40',
                            borderTop: '2px solid #ffffff',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite'
                          }} />
                        )}
                        {alertLogsLoading ? 'Fetching...' : 'Fetch Logs'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                    {analyzingLogs ? (
                      <div style={{
                        background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                        border: '1px solid #7dd3fc',
                        borderRadius: '12px',
                        padding: '32px',
                        marginBottom: '12px',
                        height: '420px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '16px',
                        color: '#0369a1'
                      }}>
                        <div style={{
                          width: '48px',
                          height: '48px',
                          border: '4px solid #bae6fd',
                          borderTop: '4px solid #0369a1',
                          borderRadius: '50%',
                          animation: 'spin 1s linear infinite',
                          marginBottom: '24px'
                        }} />
                        <h3 style={{
                          fontSize: '20px',
                          fontWeight: '700',
                          margin: '0 0 12px 0',
                          color: '#0c4a6e'
                        }}>
                          🤖 AI Analysis in Progress
                        </h3>
                        <p style={{
                          fontSize: '14px',
                          color: '#0369a1',
                          textAlign: 'center',
                          margin: '0 0 16px 0',
                          lineHeight: '1.5'
                        }}>
                          Our AI is analyzing {alertLogsLines} lines of Oracle alert logs...<br/>
                          This may take up to 60 seconds for detailed analysis.
                        </p>
                        <div style={{
                          background: 'rgba(14, 165, 233, 0.1)',
                          borderRadius: '8px',
                          padding: '12px 16px',
                          fontSize: '12px',
                          color: '#0c4a6e',
                          textAlign: 'center'
                        }}>
                          💡 The AI will provide detailed insights about errors, performance issues, and recommendations
                        </div>
                      </div>
                    ) : !showAnalysis ? (
                      <div style={{
                        background: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '12px',
                        padding: '16px',
                        marginBottom: '12px',
                        height: '420px',
                        overflowY: 'auto',
                        fontFamily: 'monospace',
                        fontSize: '13px',
                        lineHeight: '1.5',
                        boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.3)'
                      }}>
                        <pre style={{
                          color: '#e5e7eb',
                          margin: 0,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word'
                        }}>
                          {alertLogsContent || 'No content available'}
                        </pre>
                      </div>
                    ) : (
                      <div style={{
                        background: 'linear-gradient(135deg, #f8fafc, #ffffff)',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '16px',
                        marginBottom: '12px',
                        height: '420px',
                        overflowY: 'auto',
                        fontSize: '14px',
                        lineHeight: '1.6',
                        boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.05)'
                      }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          marginBottom: '16px',
                          paddingBottom: '12px',
                          borderBottom: '2px solid #e2e8f0'
                        }}>
                          <div style={{
                            width: '24px',
                            height: '24px',
                            background: 'linear-gradient(135deg, #10b981, #059669)',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white'
                          }}>
                            <Activity size={14} />
                          </div>
                          <h4 style={{ margin: 0, color: '#111827', fontSize: '16px', fontWeight: '700' }}>
                            AI Analysis Results
                          </h4>
                          <button
                            onClick={() => setShowAnalysis(false)}
                            style={{
                              marginLeft: 'auto',
                              background: 'none',
                              border: '1px solid #d1d5db',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              fontSize: '12px',
                              color: '#6b7280',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.background = '#f3f4f6';
                              e.target.style.color = '#374151';
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.background = 'none';
                              e.target.style.color = '#6b7280';
                            }}
                          >
                            View Logs
                          </button>
                        </div>
                        <div style={{
                          color: '#374151',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word'
                        }}>
                          {alertLogsAnalysis || 'No analysis available'}
                        </div>
                      </div>
                    )}

                    <div style={{
                      display: 'flex',
                      gap: '12px',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <button
                        onClick={() => setShowAlertLogsResults(false)}
                        style={{
                          padding: '12px 20px',
                          border: '1px solid #d1d5db',
                          borderRadius: '10px',
                          background: '#ffffff',
                          color: '#374151',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.transform = 'translateY(-1px)';
                          e.target.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.12)';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.transform = 'translateY(0)';
                          e.target.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.08)';
                        }}
                      >
                        Fetch New Logs
                      </button>
                      <button
                        onClick={analyzeAlertLogs}
                        disabled={analyzingLogs || !alertLogsContent}
                        style={{
                          padding: '12px 20px',
                          border: 'none',
                          borderRadius: '10px',
                          background: analyzingLogs || !alertLogsContent
                            ? '#9ca3af'
                            : 'linear-gradient(135deg, #10b981, #059669)',
                          color: 'white',
                          fontSize: '14px',
                          fontWeight: '600',
                          cursor: analyzingLogs || !alertLogsContent
                            ? 'not-allowed'
                            : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          boxShadow: analyzingLogs || !alertLogsContent
                            ? 'none'
                            : '0 4px 12px rgba(16, 185, 129, 0.25)'
                        }}
                        onMouseEnter={(e) => {
                          if (!analyzingLogs && alertLogsContent) {
                            e.target.style.transform = 'translateY(-1px)';
                            e.target.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.35)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!analyzingLogs && alertLogsContent) {
                            e.target.style.transform = 'translateY(0)';
                            e.target.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)';
                          }
                        }}
                      >
                        {analyzingLogs && (
                          <div style={{
                            width: '16px',
                            height: '16px',
                            border: '2px solid #ffffff40',
                            borderTop: '2px solid #ffffff',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite'
                          }} />
                        )}
                        🤖 {analyzingLogs ? 'Analyzing...' : 'AI Analysis'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Log Files Modal */}
        {showLogFileModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }} onClick={() => {
            setShowLogFileModal(false);
            setRequestId('');
            setLogFileLoading(false);
            setLogFileProgress('');
          }}>
            <div style={{
              maxWidth: '550px',
              borderRadius: '20px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              backdropFilter: 'blur(20px)',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.8))',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              width: '100%',
              position: 'relative',
              animation: 'modalSlideIn 0.3s ease-out'
            }} onClick={e => e.stopPropagation()}>
              <div style={{
                padding: '24px 32px',
                borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
                background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
                borderRadius: '20px 20px 0 0',
                flexShrink: 0,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: '0 6px 15px rgba(239, 68, 68, 0.25)'
                  }}>
                    <FileText size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                      Fetch Log File
                    </h2>
                    <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                      {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                        ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                        : 'Connected Database'
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowLogFileModal(false);
                    setRequestId('');
                    setLogFileLoading(false);
                    setLogFileProgress('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '8px',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6b7280',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f3f4f6';
                    e.target.style.color = '#111827';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'none';
                    e.target.style.color = '#6b7280';
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <div style={{ marginBottom: '32px' }}>
                    <label style={{
                      display: 'block',
                      fontSize: '16px',
                      fontWeight: '700',
                      color: '#111827',
                      marginBottom: '12px',
                      letterSpacing: '-0.01em'
                    }}>
                      Request ID
                    </label>
                    <input
                      type="text"
                      value={requestId}
                      onChange={(e) => setRequestId(e.target.value)}
                      placeholder="Enter Request ID"
                      style={{
                        width: '100%',
                        padding: '16px 20px',
                        border: '2px solid rgba(226, 232, 240, 0.6)',
                        borderRadius: '12px',
                        fontSize: '16px',
                        fontWeight: '500',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        outline: 'none',
                        background: 'rgba(248, 250, 252, 0.5)',
                        backdropFilter: 'blur(10px)'
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = '#ef4444';
                        e.target.style.boxShadow = '0 0 0 4px rgba(239, 68, 68, 0.1)';
                        e.target.style.background = 'rgba(255, 255, 255, 0.8)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = 'rgba(226, 232, 240, 0.6)';
                        e.target.style.boxShadow = 'none';
                        e.target.style.background = 'rgba(248, 250, 252, 0.5)';
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <button
                      onClick={fetchLogFile}
                      disabled={logFileLoading || !requestId.trim()}
                      style={{
                        padding: '16px 32px',
                        border: 'none',
                        borderRadius: '12px',
                        background: logFileLoading || !requestId.trim()
                          ? '#9ca3af'
                          : 'linear-gradient(135deg, #ef4444, #dc2626)',
                        color: 'white',
                        fontSize: '16px',
                        fontWeight: '700',
                        cursor: logFileLoading || !requestId.trim()
                          ? 'not-allowed'
                          : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: logFileLoading || !requestId.trim()
                          ? 'none'
                          : '0 8px 20px rgba(239, 68, 68, 0.3)',
                        minWidth: '180px',
                        justifyContent: 'center'
                      }}
                      onMouseEnter={(e) => {
                        if (!logFileLoading && requestId.trim()) {
                          e.target.style.transform = 'translateY(-2px) scale(1.02)';
                          e.target.style.boxShadow = '0 12px 25px rgba(239, 68, 68, 0.4)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!logFileLoading && requestId.trim()) {
                          e.target.style.transform = 'translateY(0) scale(1)';
                          e.target.style.boxShadow = '0 8px 20px rgba(239, 68, 68, 0.3)';
                        }
                      }}
                    >
                      {logFileLoading && (
                        <div style={{
                          width: '18px',
                          height: '18px',
                          border: '2px solid #ffffff40',
                          borderTop: '2px solid #ffffff',
                          borderRadius: '50%',
                          animation: 'spin 1s linear infinite'
                        }} />
                      )}
                      {logFileLoading ? 'Processing...' : 'Fetch Log File'}
                    </button>

                    {/* Clean Progress Text Below Button */}
                    {logFileLoading && logFileProgress && (
                      <div style={{
                        textAlign: 'center',
                        color: '#6b7280',
                        fontSize: '14px',
                        fontWeight: '500',
                        animation: 'fadeIn 0.3s ease-in'
                      }}>
                        {logFileProgress}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Output Files Modal */}
        {showOutputFileModal && (
          <ModalOverlay onClick={() => {
            setShowOutputFileModal(false);
            setOutputRequestId('');
            setOutputFileLoading(false);
            setOutputFileProgress('');
          }}>
            <ModalContent onClick={(e) => e.stopPropagation()} style={{
              maxWidth: '550px',
              borderRadius: '20px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              backdropFilter: 'blur(20px)',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.8))',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}>
              <ModalHeader style={{
                padding: '24px 32px',
                borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
                background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
                borderRadius: '20px 20px 0 0',
                flexShrink: 0
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: '0 6px 15px rgba(139, 92, 246, 0.25)'
                  }}>
                    <Upload size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                      Fetch Output File
                    </h2>
                    <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                      {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                        ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                        : 'Connected Database'
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowOutputFileModal(false);
                    setOutputRequestId('');
                    setOutputFileLoading(false);
                    setOutputFileProgress('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '8px',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6b7280',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f3f4f6';
                    e.target.style.color = '#111827';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'none';
                    e.target.style.color = '#6b7280';
                  }}
                >
                  <X size={20} />
                </button>
              </ModalHeader>

              <ModalBody style={{ padding: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <div style={{ marginBottom: '32px' }}>
                    <label style={{
                      display: 'block',
                      fontSize: '16px',
                      fontWeight: '700',
                      color: '#111827',
                      marginBottom: '12px',
                      letterSpacing: '-0.01em'
                    }}>
                      Request ID
                    </label>
                    <input
                      type="text"
                      value={outputRequestId}
                      onChange={(e) => setOutputRequestId(e.target.value)}
                      placeholder="Enter Request ID (e.g., 426066909)"
                      style={{
                        width: '100%',
                        padding: '16px 20px',
                        fontSize: '16px',
                        border: '1px solid rgba(226, 232, 240, 0.6)',
                        borderRadius: '12px',
                        outline: 'none',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        background: 'rgba(248, 250, 252, 0.5)',
                        color: '#111827',
                        fontWeight: '500',
                        backdropFilter: 'blur(10px)'
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = '#8b5cf6';
                        e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)';
                        e.target.style.background = 'rgba(255, 255, 255, 0.8)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = 'rgba(226, 232, 240, 0.6)';
                        e.target.style.boxShadow = 'none';
                        e.target.style.background = 'rgba(248, 250, 252, 0.5)';
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <button
                      onClick={fetchOutputFile}
                      disabled={outputFileLoading || !outputRequestId.trim()}
                      style={{
                        padding: '16px 32px',
                        border: 'none',
                        borderRadius: '12px',
                        background: outputFileLoading || !outputRequestId.trim()
                          ? '#9ca3af'
                          : 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                        color: 'white',
                        fontSize: '16px',
                        fontWeight: '700',
                        cursor: outputFileLoading || !outputRequestId.trim()
                          ? 'not-allowed'
                          : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: outputFileLoading || !outputRequestId.trim()
                          ? 'none'
                          : '0 8px 20px rgba(139, 92, 246, 0.3)',
                        minWidth: '180px',
                        justifyContent: 'center'
                      }}
                      onMouseEnter={(e) => {
                        if (!outputFileLoading && outputRequestId.trim()) {
                          e.target.style.transform = 'translateY(-2px) scale(1.02)';
                          e.target.style.boxShadow = '0 12px 25px rgba(139, 92, 246, 0.4)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!outputFileLoading && outputRequestId.trim()) {
                          e.target.style.transform = 'translateY(0) scale(1)';
                          e.target.style.boxShadow = '0 8px 20px rgba(139, 92, 246, 0.3)';
                        }
                      }}
                    >
                      {outputFileLoading && (
                        <div style={{
                          width: '18px',
                          height: '18px',
                          border: '2px solid #ffffff40',
                          borderTop: '2px solid #ffffff',
                          borderRadius: '50%',
                          animation: 'spin 1s linear infinite'
                        }} />
                      )}
                      {outputFileLoading ? 'Processing...' : 'Fetch Output File'}
                    </button>

                    {/* Clean Progress Text Below Button */}
                    {outputFileLoading && outputFileProgress && (
                      <div style={{
                        textAlign: 'center',
                        color: '#6b7280',
                        fontSize: '14px',
                        fontWeight: '500',
                        animation: 'fadeIn 0.3s ease-in'
                      }}>
                        {outputFileProgress}
                      </div>
                    )}
                  </div>
                </div>
              </ModalBody>
            </ModalContent>
          </ModalOverlay>
        )}

        {/* LDT Files Modal */}
        {showLdtModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }} onClick={() => setShowLdtModal(false)}>
            <div style={{
              background: 'white',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '400px',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              animation: 'modalSlideIn 0.3s ease-out'
            }} onClick={e => e.stopPropagation()}>
              <div style={{
                padding: '24px 32px',
                borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
                background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
                borderRadius: '20px 20px 0 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: '0 6px 15px rgba(16, 185, 129, 0.25)'
                  }}>
                    <Archive size={20} />
                  </div>
                  <div>
                    <h2 style={{
                      margin: 0,
                      color: '#111827',
                      fontSize: '20px',
                      fontWeight: '700',
                      letterSpacing: '-0.01em'
                    }}>LDT Files</h2>
                    <p style={{
                      margin: '2px 0 0 0',
                      color: '#6b7280',
                      fontSize: '13px',
                      fontWeight: '500'
                    }}>
                      {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                        ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                        : 'Connect to a database to generate LDT files'
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowLdtModal(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '8px',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6b7280',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f3f4f6';
                    e.target.style.color = '#111827';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'none';
                    e.target.style.color = '#6b7280';
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{
                padding: '32px',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                alignItems: 'center'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <h3 style={{
                    color: '#111827',
                    fontSize: '18px',
                    fontWeight: '600',
                    margin: '0 0 8px 0'
                  }}>FNDLOAD LDT Files</h3>
                  <p style={{
                    color: '#6b7280',
                    fontSize: '14px',
                    margin: 0,
                    lineHeight: '1.5'
                  }}>Generate and download Oracle EBS LDT files using FNDLOAD commands</p>
                </div>

                <button
                  onClick={() => {
                    setShowLdtModal(false);
                    setShowLdtFormModal(true);
                    fetchFndloadTypes();
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '14px 28px',
                    fontSize: '15px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.35)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)';
                  }}
                >
                  <Download size={16} />
                  Generate LDT File
                </button>
              </div>
            </div>
          </div>
        )}

        {/* LDT Form Modal */}
        {showLdtFormModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }} onClick={() => {
            setShowLdtFormModal(false);
            setSelectedFndloadType('');
            setLdtInputs({});
            setLdtProgress('');
            setLdtError(null);
          }}>
            <div style={{
              background: 'white',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '600px',
              maxHeight: '80vh',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              animation: 'modalSlideIn 0.3s ease-out'
            }} onClick={e => e.stopPropagation()}>
              <div style={{
                padding: '24px 32px',
                borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
                background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
                borderRadius: '20px 20px 0 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
                position: 'sticky',
                top: 0,
                zIndex: 1
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: '0 6px 15px rgba(16, 185, 129, 0.25)'
                  }}>
                    <Archive size={20} />
                  </div>
                  <div>
                    <h2 style={{
                      margin: 0,
                      color: '#111827',
                      fontSize: '20px',
                      fontWeight: '700',
                      letterSpacing: '-0.01em'
                    }}>Generate LDT File</h2>
                    <p style={{
                      margin: '2px 0 0 0',
                      color: '#6b7280',
                      fontSize: '13px',
                      fontWeight: '500'
                    }}>
                      {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                        ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                        : 'Connect to a database to generate files'
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowLdtFormModal(false);
                    setSelectedFndloadType('');
                    setLdtInputs({});
                    setLdtProgress('');
                    setLdtError(null);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '8px',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6b7280',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f3f4f6';
                    e.target.style.color = '#111827';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'none';
                    e.target.style.color = '#6b7280';
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Error Display - Fixed below header */}
              {ldtError && (
                <div style={{
                  padding: '12px 16px',
                  margin: '16px 24px 0 24px',
                  background: 'linear-gradient(135deg, #fef2f2, #fee2e2)',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  color: '#dc2626',
                  fontSize: '14px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexShrink: 0
                }}>
                  <span style={{ fontSize: '16px' }}>⚠️</span>
                  {ldtError}
                </div>
              )}

              <div style={{
                padding: '32px',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                overflow: 'auto',
                flex: 1
              }}>
                {/* FNDLOAD Type Selection */}
                <div>
                  <label style={{
                    display: 'block',
                    color: '#374151',
                    fontSize: '14px',
                    fontWeight: '500',
                    marginBottom: '8px'
                  }}>
                    Select FNDLOAD Type
                  </label>
                  <select
                    value={selectedFndloadType}
                    onChange={(e) => {
                      setSelectedFndloadType(e.target.value);
                      setLdtInputs({});
                    }}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px',
                      backgroundColor: 'white',
                      color: '#374151'
                    }}
                  >
                    <option value="">Choose FNDLOAD type...</option>
                    {fndloadTypes.map((type, index) => (
                      <option key={index} value={type.type}>
                        {type.type}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dynamic Input Fields */}
                {selectedFndloadType && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h4 style={{
                      color: '#374151',
                      fontSize: '16px',
                      fontWeight: '600',
                      margin: '0 0 8px 0'
                    }}>
                      Required Parameters
                    </h4>

                    {getRequiredInputsForType(selectedFndloadType).map((input) => (
                      <div key={input}>
                        <label style={{
                          display: 'block',
                          color: '#374151',
                          fontSize: '14px',
                          fontWeight: '500',
                          marginBottom: '6px'
                        }}>
                          {input.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </label>
                        <input
                          type="text"
                          value={ldtInputs[input] || ''}
                          onChange={(e) => setLdtInputs(prev => ({
                            ...prev,
                            [input]: e.target.value
                          }))}
                          placeholder={`Enter ${input.replace(/_/g, ' ').toLowerCase()}`}
                          style={{
                            width: '100%',
                            padding: '12px',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            backgroundColor: 'white',
                            color: '#374151'
                          }}
                        />
                      </div>
                    ))}

                    {/* LDT File Name */}
                    <div>
                      <label style={{
                        display: 'block',
                        color: '#374151',
                        fontSize: '14px',
                        fontWeight: '500',
                        marginBottom: '6px'
                      }}>
                        LDT File Name (without extension)
                      </label>
                      <input
                        type="text"
                        value={ldtInputs.ldt_file || ''}
                        onChange={(e) => setLdtInputs(prev => ({
                          ...prev,
                          ldt_file: e.target.value
                        }))}
                        placeholder="Enter file name"
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '14px',
                          backgroundColor: 'white',
                          color: '#374151'
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div style={{
                  display: 'flex',
                  gap: '12px',
                  marginTop: '20px'
                }}>
                  <button
                    onClick={() => {
                      setShowLdtFormModal(false);
                      setSelectedFndloadType('');
                      setLdtInputs({});
                      setLdtProgress('');
                      setLdtError(null);
                    }}
                    style={{
                      flex: 1,
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '500',
                      backgroundColor: 'white',
                      color: '#374151',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={executeFndloadCommand}
                    disabled={!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading}
                    style={{
                      flex: 1,
                      padding: '12px',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '600',
                      backgroundColor: (!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading) ? '#d1d5db' : '#10b981',
                      color: 'white',
                      cursor: (!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading) ? 'not-allowed' : 'pointer',
                      opacity: (!selectedFndloadType || !ldtInputs.ldt_file || ldtLoading) ? 0.6 : 1
                    }}
                  >
                    {ldtLoading ? 'Generating...' : 'Generate LDT File'}
                  </button>
                </div>

                {/* Progress Display */}
                {ldtLoading && ldtProgress && (
                  <div style={{
                    textAlign: 'center',
                    color: '#6b7280',
                    fontSize: '14px',
                    fontWeight: '500',
                    animation: 'fadeIn 0.3s ease-in'
                  }}>
                    {ldtProgress}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Packages Modal */}
        {showPackageModal && (
          <PackageCard
            onClose={() => setShowPackageModal(false)}
            databaseId={connectedDatabase}
            databaseName={databases.find(db => db.id === connectedDatabase)?.db_name}
          />
        )}

        {/* Views Modal */}
        {showViewsModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            backdropFilter: 'blur(4px)'
          }} onClick={() => setShowViewsModal(false)}>
            <div style={{
              background: 'white',
              borderRadius: '16px',
              width: '90%',
              maxWidth: '1000px',
              maxHeight: '90vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
            }} onClick={e => e.stopPropagation()}>
              <ViewsCard
                onClose={() => setShowViewsModal(false)}
                databaseId={connectedDatabase}
                databaseName={databases.find(db => db.id === connectedDatabase)?.db_name}
              />
            </div>
          </div>
        )}

        {/* Module Export Modal */}
        {showModuleExportModal && (
          <ModuleFileExport
            onClose={() => setShowModuleExportModal(false)}
            databaseId={connectedDatabase}
            databaseName={databases.find(db => db.id === connectedDatabase)?.db_name}
          />
        )}

        {/* Inactive Sessions Modal */}
        {showInactiveSessionModal && (
          <InactiveSessionCard
            onClose={() => setShowInactiveSessionModal(false)}
            connectedDatabase={connectedDatabase}
            databaseName={databases.find(db => db.id === connectedDatabase)?.db_name}
          />
        )}

        {/* Concurrent Programs Modal */}
        {showConcurrentProgramsModal && (
          <ModalOverlay onClick={() => setShowConcurrentProgramsModal(false)}>
            <ModalContent onClick={(e) => e.stopPropagation()} style={{
              maxWidth: '1200px',
              borderRadius: '20px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.15)',
              backdropFilter: 'blur(20px)',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.8))',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}>
              <ModalHeader style={{
                padding: '24px 32px',
                borderBottom: '1px solid rgba(226, 232, 240, 0.3)',
                background: 'linear-gradient(135deg, rgba(248, 250, 252, 0.5), rgba(255, 255, 255, 0.3))',
                borderRadius: '20px 20px 0 0',
                flexShrink: 0
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: '0 6px 15px rgba(59, 130, 246, 0.25)'
                  }}>
                    <Play size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                      Concurrent Programs
                    </h2>
                    <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                      {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                        ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                        : 'Connect to a database'
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowConcurrentProgramsModal(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '8px',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6b7280',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = '#f3f4f6';
                    e.target.style.color = '#111827';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'none';
                    e.target.style.color = '#6b7280';
                  }}
                >
                  <X size={20} />
                </button>
              </ModalHeader>

              <ModalBody style={{ padding: '24px 32px', flex: 1, overflowY: 'auto' }}>
                {loadingConcurrentPrograms ? (
                  <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      border: '3px solid #e5e7eb',
                      borderTop: '3px solid #3b82f6',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite',
                      margin: '0 auto 16px'
                    }} />
                    Loading concurrent programs...
                  </div>
                ) : concurrentProgramsError ? (
                  <div style={{
                    textAlign: 'center',
                    padding: '40px',
                    color: '#ef4444',
                    background: '#fef2f2',
                    borderRadius: '12px',
                    border: '1px solid #fecaca'
                  }}>
                    <AlertTriangle size={32} style={{ marginBottom: '12px' }} />
                    <p style={{ margin: 0, fontSize: '14px', fontWeight: '500' }}>{concurrentProgramsError}</p>
                  </div>
                ) : concurrentPrograms.length === 0 ? (
                  <div style={{
                    textAlign: 'center',
                    padding: '60px 20px',
                    color: '#6b7280'
                  }}>
                    <Play size={48} style={{ marginBottom: '16px', opacity: 0.3 }} />
                    <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: '600', color: '#111827' }}>
                      No Running Programs
                    </h3>
                    <p style={{ margin: 0, fontSize: '14px' }}>
                      There are no concurrent programs currently running.
                    </p>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '14px'
                    }}>
                      <thead>
                        <tr style={{
                          background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)',
                          borderBottom: '2px solid #e2e8f0'
                        }}>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '700', color: '#111827' }}>Request ID</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '700', color: '#111827' }}>Program Name</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '700', color: '#111827' }}>User</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '700', color: '#111827' }}>Request Date</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '700', color: '#111827' }}>Phase</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: '700', color: '#111827' }}>Status</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: '700', color: '#111827' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {concurrentPrograms.map((program, index) => (
                          <tr key={program.REQUEST_ID} style={{
                            borderBottom: '1px solid #e5e7eb',
                            background: index % 2 === 0 ? 'white' : '#fafafa',
                            transition: 'background 0.2s'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.background = '#f0f9ff'}
                          onMouseLeave={(e) => e.currentTarget.style.background = index % 2 === 0 ? 'white' : '#fafafa'}
                          >
                            <td style={{ padding: '12px 16px', color: '#111827', fontWeight: '600' }}>{program.REQUEST_ID}</td>
                            <td style={{ padding: '12px 16px', color: '#111827', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {program.CONCURRENT_PROGRAM_NAME}
                            </td>
                            <td style={{ padding: '12px 16px', color: '#6b7280' }}>{program.USERNAME}</td>
                            <td style={{ padding: '12px 16px', color: '#6b7280' }}>{program.REQUEST_DATE}</td>
                            <td style={{ padding: '12px 16px' }}>
                              <span style={{
                                padding: '4px 12px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '600',
                                background: program.PHASE_CODE === 'R' ? '#dbeafe' : '#fef3c7',
                                color: program.PHASE_CODE === 'R' ? '#1e40af' : '#92400e'
                              }}>
                                {program.PHASE_CODE === 'R' ? 'Running' : 'Pending'}
                              </span>
                            </td>
                            <td style={{ padding: '12px 16px' }}>
                              <span style={{
                                padding: '4px 12px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '600',
                                background: '#dcfce7',
                                color: '#166534'
                              }}>
                                {program.STATUS_CODE}
                              </span>
                            </td>
                            <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                              <button
                                onClick={() => killConcurrentProgram(program.REQUEST_ID)}
                                style={{
                                  padding: '6px 16px',
                                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '8px',
                                  fontSize: '13px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.2)'
                                }}
                                onMouseEnter={(e) => {
                                  e.target.style.transform = 'translateY(-1px)';
                                  e.target.style.boxShadow = '0 4px 12px rgba(239, 68, 68, 0.3)';
                                }}
                                onMouseLeave={(e) => {
                                  e.target.style.transform = 'translateY(0)';
                                  e.target.style.boxShadow = '0 2px 8px rgba(239, 68, 68, 0.2)';
                                }}
                              >
                                Kill
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </ModalBody>
            </ModalContent>
          </ModalOverlay>
        )}

        {/* Advanced Query Lookup Modal */}
        {showAdvancedQueryModal && (
          <ModalOverlay onClick={() => setShowAdvancedQueryModal(false)}>
            <ModalContent onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
              <ModalHeader>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Advanced Query Lookup
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                      ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                      : 'Connect to a database'
                    }
                  </p>
                </div>
                <button onClick={() => setShowAdvancedQueryModal(false)} style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '0',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '6px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = '#f3f4f6';
                  e.target.style.color = '#111827';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'none';
                  e.target.style.color = '#6b7280';
                }}>×</button>
              </ModalHeader>
              <ModalBody>
                <AdvancedQueryLookupContent connectedDatabase={connectedDatabase} />
              </ModalBody>
            </ModalContent>
          </ModalOverlay>
        )}

        {/* Create User Modal */}
        {showCreateUserModal && (
          <ModalOverlay onClick={() => setShowCreateUserModal(false)}>
            <ModalContent onClick={(e) => e.stopPropagation()} style={{ maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto' }}>
              <ModalHeader>
                <div>
                  <h2 style={{ margin: 0, color: '#111827', fontSize: '20px', fontWeight: '700', letterSpacing: '-0.01em' }}>
                    Create User
                  </h2>
                  <p style={{ margin: '2px 0 0 0', color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>
                    {connectedDatabase && databases.find(db => db.id === connectedDatabase)?.db_name
                      ? `From: ${databases.find(db => db.id === connectedDatabase)?.db_name}`
                      : 'Connect to a database'
                    }
                  </p>
                </div>
                <button onClick={() => setShowCreateUserModal(false)} style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '0',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '6px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = '#f3f4f6';
                  e.target.style.color = '#111827';
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = 'none';
                  e.target.style.color = '#6b7280';
                }}>×</button>
              </ModalHeader>
              <ModalBody>
                <CreateUserContent
                  connectedDatabase={connectedDatabase}
                  onClose={() => setShowCreateUserModal(false)}
                />
              </ModalBody>
            </ModalContent>
          </ModalOverlay>
        )}

      </DashboardContainer>
    );
};

export default DBADashboard;
