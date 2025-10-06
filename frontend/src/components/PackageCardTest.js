import React, { useState } from 'react';

const PackageCardTest = () => {
  const [showModal, setShowModal] = useState(false);

  const handleClick = () => {
    console.log('🎯 TEST: Card clicked!');
    alert('Package card clicked!');
    setShowModal(true);
  };

  return (
    <div>
      {/* Simple Test Card */}
      <div
        onClick={handleClick}
        style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          borderRadius: '16px',
          padding: '24px',
          cursor: 'pointer',
          color: 'white',
          margin: '10px',
          minHeight: '150px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'relative',
          zIndex: 10,
          pointerEvents: 'auto',
          userSelect: 'none'
        }}
      >
        <div style={{ fontSize: '24px', marginBottom: '10px' }}>📦</div>
        <h3 style={{ margin: '0 0 8px 0', fontSize: '18px' }}>TEST Package Card</h3>
        <p style={{ margin: 0, fontSize: '14px', textAlign: 'center' }}>
          Click me to test if click events work
        </p>
      </div>

      {/* Simple Modal */}
      {showModal && (
        <div
          style={{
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
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              maxWidth: '400px'
            }}
            onClick={e => e.stopPropagation()}
          >
            <h3>Test Modal</h3>
            <p>Click events are working!</p>
            <button onClick={() => setShowModal(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PackageCardTest;