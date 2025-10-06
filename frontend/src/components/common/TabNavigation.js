import React from 'react';
import { TabContainer, TabButton } from '../../styles/SharedComponents';

const TabNavigation = ({ activeTab, setActiveTab, tabs }) => {
  return (
    <TabContainer>
      {tabs.map((tab, index) => (
        <TabButton
          key={tab.id}
          active={activeTab === tab.id}
          marginLeft={index > 0 ? '8px' : '0'}
          onClick={() => setActiveTab(tab.id)}
        >
          {tab.icon && <tab.icon size={16} />}
          {tab.label}
          {tab.count !== undefined && ` (${tab.count})`}
        </TabButton>
      ))}
    </TabContainer>
  );
};

export default TabNavigation;