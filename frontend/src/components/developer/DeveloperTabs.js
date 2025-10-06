import React from 'react';
import { Home, Activity, Archive, FileText, Database, Settings } from 'lucide-react';
import { ContentCard, SectionHeader, StatsGrid, InfoCard } from '../../styles/SharedComponents';
import StatsCard from '../common/StatsCard';

export const HomeTab = ({ databases, connectedDatabases, onDatabaseClick }) => {
  return (
    <>
      <StatsGrid>
        <StatsCard
          icon={connectedDatabases.size > 0 ? Activity : Database}
          title={connectedDatabases.size > 0 ? 'Database Connected' : 'Connect to Database'}
          value={connectedDatabases.size > 0 ? `${connectedDatabases.size} Connected` : `${databases.length} Available`}
          subtitle={connectedDatabases.size > 0 
            ? databases.find(db => connectedDatabases.has(db.id))?.db_name || 'Multiple databases'
            : null
          }
          color={connectedDatabases.size > 0 ? "#059669" : "#6b7280"}
          onClick={onDatabaseClick}
        />
        
        <StatsCard
          icon={FileText}
          title="Recent Reports"
          value="12"
          color="#3b82f6"
        />
        
        <StatsCard
          icon={Activity}
          title="Query Performance"
          value="Good"
          subtitle="Avg response: 45ms"
          color="#10b981"
        />
        
        <StatsCard
          icon={Database}
          title="Last Activity"
          value="2h ago"
          color="#6b7280"
        />
      </StatsGrid>
    </>
  );
};

export const LogTab = () => {
  return (
    <ContentCard>
      <SectionHeader>
        <Activity size={24} color="#3b82f6" />
        <h2>System Logs & Activity</h2>
      </SectionHeader>
      
      <StatsGrid marginBottom="24px">
        <StatsCard
          title="Recent Activities"
          textAlign="left"
        >
          <div style={{ color: '#6b7280', fontSize: '14px' }}>
            • Database connection established at 09:15 AM<br/>
            • Query executed: SELECT * FROM users at 09:20 AM<br/>
            • Report generated: User Activity Summary at 09:45 AM<br/>
            • Database disconnected at 10:30 AM
          </div>
        </StatsCard>
        
        <StatsCard
          title="Error Logs"
          textAlign="left"
        >
          <div style={{ color: '#dc2626', fontSize: '14px' }}>
            No errors detected in the last 24 hours
          </div>
        </StatsCard>
      </StatsGrid>
      
      <InfoCard
        background="#fef3c7"
        borderColor="#fbbf24"
        color="#92400e"
      >
        <strong>Note:</strong> Detailed logging functionality will be available in the next release.
      </InfoCard>
    </ContentCard>
  );
};

export const FileTab = () => {
  return (
    <ContentCard>
      <SectionHeader>
        <Archive size={24} color="#3b82f6" />
        <h2>File Management</h2>
      </SectionHeader>
      
      <StatsGrid marginBottom="24px">
        <StatsCard
          icon={FileText}
          title="Generated Reports"
          textAlign="center"
        >
          <p>Access and download your database reports</p>
          <button style={{
            background: '#3b82f6',
            color: 'white'
          }}>
            Browse Files
          </button>
        </StatsCard>
        
        <StatsCard
          icon={Database}
          title="Data Exports"
          textAlign="center"
        >
          <p>Export data in various formats (CSV, JSON, XML)</p>
          <button style={{
            background: '#059669',
            color: 'white'
          }}>
            Export Data
          </button>
        </StatsCard>
        
        <StatsCard
          icon={Settings}
          title="Oracle Data Loader"
          textAlign="center"
        >
          <p>Professional bulk data import solution</p>
          <button style={{
            background: '#10b981',
            color: 'white'
          }}>
            Import Data
          </button>
        </StatsCard>
      </StatsGrid>
      
    </ContentCard>
  );
};