import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Card from '../components/Card';
import './AdminDashboard.css';

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalRides: 1247,
    activeRides: 23,
    totalDrivers: 156,
    onlineDrivers: 78,
    totalRiders: 2341,
    revenue: 125480,
    averageRating: 4.6,
  });

  return (
    <div className="admin-dashboard">
      <h1>🎯 Admin Dashboard</h1>
      <p className="welcome-message">Welcome, {user?.first_name}!</p>

      <div className="stats-grid">
        <Card title="Total Rides" className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.totalRides.toLocaleString()}</div>
            <div className="stat-label">All-time rides</div>
          </div>
        </Card>

        <Card title="Active Rides" className="stat-card">
          <div className="stat-content">
            <div className="stat-number active">{stats.activeRides}</div>
            <div className="stat-label">Currently ongoing</div>
          </div>
        </Card>

        <Card title="Drivers" className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.totalDrivers}</div>
            <div className="stat-label">
              {stats.onlineDrivers} online
            </div>
          </div>
        </Card>

        <Card title="Riders" className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.totalRiders.toLocaleString()}</div>
            <div className="stat-label">Registered users</div>
          </div>
        </Card>

        <Card title="Revenue" className="stat-card">
          <div className="stat-content">
            <div className="stat-number">₹{stats.revenue.toLocaleString()}</div>
            <div className="stat-label">Total earnings</div>
          </div>
        </Card>

        <Card title="Rating" className="stat-card">
          <div className="stat-content">
            <div className="stat-number">⭐ {stats.averageRating}</div>
            <div className="stat-label">Average rating</div>
          </div>
        </Card>
      </div>

      <div className="admin-sections">
        <Card title="Recent Activity">
          <div className="activity-list">
            <div className="activity-item">
              <div className="activity-icon">🚗</div>
              <div className="activity-details">
                <div className="activity-title">New ride completed</div>
                <div className="activity-time">2 minutes ago</div>
              </div>
            </div>
            <div className="activity-item">
              <div className="activity-icon">👤</div>
              <div className="activity-details">
                <div className="activity-title">New driver registered</div>
                <div className="activity-time">15 minutes ago</div>
              </div>
            </div>
            <div className="activity-item">
              <div className="activity-icon">💰</div>
              <div className="activity-details">
                <div className="activity-title">Payment processed</div>
                <div className="activity-time">1 hour ago</div>
              </div>
            </div>
            <div className="activity-item">
              <div className="activity-icon">🎉</div>
              <div className="activity-details">
                <div className="activity-title">500 rides milestone reached</div>
                <div className="activity-time">3 hours ago</div>
              </div>
            </div>
          </div>
        </Card>

        <Card title="System Status">
          <div className="system-status">
            <div className="status-item">
              <span className="status-label">Database</span>
              <span className="status-indicator success">✓ Online</span>
            </div>
            <div className="status-item">
              <span className="status-label">Redis Cache</span>
              <span className="status-indicator success">✓ Online</span>
            </div>
            <div className="status-item">
              <span className="status-label">WebSocket</span>
              <span className="status-indicator success">✓ Connected</span>
            </div>
            <div className="status-item">
              <span className="status-label">Payment Gateway</span>
              <span className="status-indicator success">✓ Active</span>
            </div>
            <div className="status-item">
              <span className="status-label">Maps Service</span>
              <span className="status-indicator success">✓ Active</span>
            </div>
          </div>
        </Card>
      </div>

      <Card title="Quick Actions">
        <div className="quick-actions">
          <button className="action-button">📊 View Reports</button>
          <button className="action-button">👥 Manage Drivers</button>
          <button className="action-button">🚗 View All Rides</button>
          <button className="action-button">⚙️ System Settings</button>
        </div>
      </Card>
    </div>
  );
};

export default AdminDashboard;

