#!/bin/bash

# Navigate to frontend directory
cd "$(dirname "$0")/frontend"

echo "Setting up React frontend..."

# Install npm packages
echo "Installing npm packages..."
npm install

# Start React development server
echo "Starting React development server on http://localhost:3000..."
npm start