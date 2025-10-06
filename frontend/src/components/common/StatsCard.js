import React from 'react';
import { StatCard } from '../../styles/SharedComponents';

const StatsCard = ({ 
  icon: Icon, 
  title, 
  value, 
  subtitle, 
  onClick, 
  color = '#3b82f6',
  textAlign = 'left',
  children 
}) => {
  return (
    <StatCard 
      clickable={!!onClick} 
      onClick={onClick}
      textAlign={textAlign}
    >
      {Icon && (
        <div className="icon">
          <Icon size={24} color={color} />
        </div>
      )}
      <div className="content">
        <h3>{title}</h3>
        {value && <p style={{ fontSize: '20px', fontWeight: '600', color: '#1f2937' }}>{value}</p>}
        {subtitle && <p style={{ fontSize: '12px', color: '#9ca3af' }}>{subtitle}</p>}
        {children}
      </div>
    </StatCard>
  );
};

export default StatsCard;