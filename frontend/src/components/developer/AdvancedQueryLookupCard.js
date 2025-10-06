import React, { useState } from 'react';
import styled from 'styled-components';
import { Search, Loader, AlertCircle } from 'lucide-react';

const Card = styled.div`
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);
  border: 1px solid rgba(102, 126, 234, 0.2);
  transition: all 0.3s ease;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
  }
`;

const CardTitle = styled.h3`
  margin: 0 0 20px 0;
  color: white;
  font-size: 20px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 12px;
`;

const FormGroup = styled.div`
  margin-bottom: 16px;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 8px;
  color: rgba(255, 255, 255, 0.95);
  font-size: 14px;
  font-weight: 600;
`;

const Select = styled.select`
  width: 100%;
  padding: 12px 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.95);
  color: #333;
  transition: all 0.2s;

  &:focus {
    outline: none;
    border-color: white;
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.2);
  }
`;

const Input = styled.input`
  width: 100%;
  padding: 12px 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.95);
  color: #333;
  transition: all 0.2s;

  &:focus {
    outline: none;
    border-color: white;
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.2);
  }

  &::placeholder {
    color: #999;
  }
`;

const Button = styled.button`
  width: 100%;
  padding: 12px 24px;
  background: white;
  color: #667eea;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 16px;

  &:hover:not(:disabled) {
    background: #f8f9ff;
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const ResultsContainer = styled.div`
  margin-top: 20px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  padding: 16px;
  backdrop-filter: blur(10px);
`;

const ResultItem = styled.div`
  background: rgba(255, 255, 255, 0.95);
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 8px;
  color: #333;
  font-size: 13px;

  &:last-child {
    margin-bottom: 0;
  }

  strong {
    color: #667eea;
    margin-right: 8px;
  }
`;

const ErrorMessage = styled.div`
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid rgba(239, 68, 68, 0.4);
  border-radius: 8px;
  padding: 12px 16px;
  color: white;
  font-size: 14px;
  margin-top: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const EmptyState = styled.div`
  text-align: center;
  color: rgba(255, 255, 255, 0.7);
  font-size: 14px;
  padding: 20px;
`;

const AdvancedQueryLookupCard = ({
  user,
  connectedDatabase,
  databases,
  loading,
  error
}) => {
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

    setIsLoading(true);
    setErrorMsg('');
    setResults([]);

    try {
      let endpoint = '';
      let payload = {};

      if (queryType === 'request_id') {
        endpoint = '/api/monitoring/get-sid-from-request-id/';
        payload = { request_id: inputValue };
      } else if (queryType === 'pid') {
        endpoint = '/api/monitoring/get-sid-from-pid/';
        payload = { pid: inputValue };
      } else if (queryType === 'sid') {
        endpoint = '/api/monitoring/get-request-details-by-sid/';
        payload = { sid: inputValue };
      }

      // Load API service
      if (!window.api) {
        const { default: api } = await import('../../services/api.js');
        window.api = api;
      }

      const response = await window.api.post(endpoint, payload);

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

  const renderResults = () => {
    if (results.length === 0) {
      return null;
    }

    return (
      <ResultsContainer>
        {results.map((result, index) => (
          <ResultItem key={index}>
            {Object.entries(result).map(([key, value]) => (
              <div key={key}>
                <strong>{key}:</strong>
                {value || 'N/A'}
              </div>
            ))}
          </ResultItem>
        ))}
      </ResultsContainer>
    );
  };

  return (
    <Card>
      <CardTitle>
        <Search size={24} />
        Advanced Query Lookup
      </CardTitle>

      <FormGroup>
        <Label>Query Type</Label>
        <Select
          value={queryType}
          onChange={(e) => {
            setQueryType(e.target.value);
            setResults([]);
            setErrorMsg('');
          }}
        >
          <option value="request_id">Get SID from Request ID</option>
          <option value="pid">Get SID from PID</option>
          <option value="sid">Get Request Details by SID</option>
        </Select>
      </FormGroup>

      <FormGroup>
        <Label>
          {queryType === 'request_id' && 'Request ID'}
          {queryType === 'pid' && 'Process ID (PID)'}
          {queryType === 'sid' && 'Session ID (SID)'}
        </Label>
        <Input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={`Enter ${queryType === 'request_id' ? 'request ID' : queryType.toUpperCase()}...`}
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              handleSearch();
            }
          }}
        />
      </FormGroup>

      <Button onClick={handleSearch} disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader size={16} className="spin" />
            Searching...
          </>
        ) : (
          <>
            <Search size={16} />
            Search
          </>
        )}
      </Button>

      {errorMsg && (
        <ErrorMessage>
          <AlertCircle size={16} />
          {errorMsg}
        </ErrorMessage>
      )}

      {renderResults()}

      {!isLoading && !errorMsg && results.length === 0 && inputValue && (
        <EmptyState>
          Enter a value and click Search to view results
        </EmptyState>
      )}
    </Card>
  );
};

export default AdvancedQueryLookupCard;
