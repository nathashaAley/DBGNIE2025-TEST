# CPU Monitoring Setup Guide

## Overview
The DBGENIE developer dashboard now includes a professional CPU utilization monitoring chart that displays real-time CPU usage for connected database instances.

## Features

### 🎯 **Smart Instance Detection**
- Automatically detects which database instance the user is connected to
- Shows CPU data specifically for that instance (e.g., PRJ1, PRJ2, etc.)
- Displays "Connect to database" message when no instance is connected

### 📊 **Professional Chart Design**
- **Real-time line chart** with gradient fills and smooth animations
- **Interactive tooltips** showing exact CPU percentages and timestamps
- **Color-coded status indicators**:
  - 🟢 Green: Healthy (< 60%)
  - 🟡 Orange: Warning (60-80%)
  - 🔴 Red: Critical (> 80%)
- **Auto-refresh** every 30 seconds
- **Manual refresh** button with loading animation

### 📈 **Comprehensive Metrics**
- Current CPU percentage
- Average CPU over time period
- Peak CPU usage
- Last 60 minutes of data (1-minute intervals)
- Time axis with formatted timestamps

## Backend Setup

### 1. Install Required Packages
```bash
pip install paramiko psutil
```

### 2. Add Monitoring Views
Copy the monitoring endpoints from `/backend/monitoring_endpoints.py` to your Django project.

### 3. Configure URL Routing
Add to your Django `urls.py`:
```python
from django.urls import path
from . import monitoring_endpoints

urlpatterns = [
    path('api/monitoring/cpu/<int:database_id>/', 
         monitoring_endpoints.CPUMonitoringView.as_view(), 
         name='cpu_monitoring'),
    path('api/monitoring/status/<int:database_id>/', 
         monitoring_endpoints.SystemStatusView.as_view(), 
         name='system_status'),
]
```

### 4. SSH Configuration
Configure SSH access to your remote Linux servers:

1. **Create a monitoring user** on each Linux server:
   ```bash
   sudo useradd -m monitoring_user
   sudo mkdir /home/monitoring_user/.ssh
   sudo chmod 700 /home/monitoring_user/.ssh
   ```

2. **Generate SSH key pair** on your Django server:
   ```bash
   ssh-keygen -t rsa -b 4096 -f /path/to/monitoring_key
   ```

3. **Copy public key** to remote servers:
   ```bash
   sudo cp monitoring_key.pub /home/monitoring_user/.ssh/authorized_keys
   sudo chmod 600 /home/monitoring_user/.ssh/authorized_keys
   sudo chown -R monitoring_user:monitoring_user /home/monitoring_user/.ssh
   ```

4. **Update monitoring endpoints** with correct paths:
   ```python
   ssh_username = 'monitoring_user'
   ssh_key_path = '/path/to/monitoring_key'
   ```

## How It Works

### 1. **Connection Detection**
- When user connects to a database (e.g., PRJ1), the chart detects the connection
- Shows instance name and details in the chart header

### 2. **Data Fetching**
- Makes API call to `/api/monitoring/cpu/{database_id}`
- Backend connects via SSH to the Linux server hosting that database
- Runs system commands to get CPU usage for the specific Oracle/database process

### 3. **Real-time Updates**
- Chart automatically refreshes every 30 seconds
- Shows live CPU utilization with smooth animations
- Maintains 60-minute rolling window of data

### 4. **Fallback Handling**
- If SSH connection fails, shows sample data with error message
- If API is not configured, shows sample data with configuration notice
- Graceful degradation ensures chart always works

## Database Instance Monitoring

### Oracle Database
For Oracle instances, the system monitors specific processes:
```bash
ps aux | grep -E "service_name|ora_.*_service_name" | awk '{cpu+=$3} END {print cpu}'
```

### Generic Database
For other databases, monitors overall system CPU:
```bash
top -b -n 1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1
```

## Chart Features

### Visual Design
- **Gradient background** with professional blue theme
- **Smooth line rendering** with anti-aliasing
- **Grid lines** for easy reading
- **Professional typography** and spacing
- **Responsive design** that works on all screen sizes

### Interactive Elements
- **Hover tooltips** show exact values
- **Clickable refresh** button with loading states
- **Status badges** with color-coded health indicators
- **Time axis** with formatted labels

### Performance
- **Optimized SVG rendering** for smooth animations
- **Efficient data updates** without full re-renders
- **Memory-conscious** data management
- **Lightweight bundle size** with minimal dependencies

## Future Enhancements

1. **Multiple Metrics**: Add memory, disk, and network monitoring
2. **Historical Data**: Store and display longer time periods
3. **Alerts**: Set up thresholds and notifications
4. **Export**: Allow users to export monitoring data
5. **Comparison**: Compare multiple instances side-by-side

## Troubleshooting

### Common Issues

1. **No data showing**: Check SSH configuration and credentials
2. **Permission denied**: Verify monitoring user has proper permissions
3. **Connection timeout**: Check network connectivity to Linux servers
4. **Process not found**: Verify database service names and processes

### Debug Mode
Enable debug logging by setting up console logs in the browser developer tools to see detailed API responses and error messages.