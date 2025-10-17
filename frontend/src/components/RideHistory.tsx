import React from 'react';
import './RideHistory.css';

interface Ride {
  id: string;
  pickup_address: string;
  destination_address: string;
  distance_km: number;
  duration_minutes: number;
  total_fare: number;
  status: string;
  created_at: string;
  completed_at?: string;
  driver_name?: string;
}

interface RideHistoryProps {
  rides: Ride[];
}

const RideHistory: React.FC<RideHistoryProps> = ({ rides }) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'COMPLETED':
        return 'status-completed';
      case 'CANCELLED':
        return 'status-cancelled';
      default:
        return 'status-other';
    }
  };

  if (rides.length === 0) {
    return (
      <div className="ride-history-empty">
        <div className="empty-icon">🚕</div>
        <h3>No Ride History</h3>
        <p>Your completed rides will appear here</p>
      </div>
    );
  }

  return (
    <div className="ride-history-list">
      {rides.map((ride) => (
        <div key={ride.id} className="ride-history-item">
          <div className="ride-header">
            <div className="ride-date">
              📅 {formatDate(ride.completed_at || ride.created_at)}
            </div>
            <div className={`ride-status ${getStatusColor(ride.status)}`}>
              {ride.status}
            </div>
          </div>

          <div className="ride-route">
            <div className="route-point">
              <span className="route-icon pickup">📍</span>
              <div className="route-text">
                <label>Pickup</label>
                <p>{ride.pickup_address}</p>
              </div>
            </div>
            <div className="route-line"></div>
            <div className="route-point">
              <span className="route-icon destination">🎯</span>
              <div className="route-text">
                <label>Destination</label>
                <p>{ride.destination_address}</p>
              </div>
            </div>
          </div>

          <div className="ride-details">
            <div className="detail-item">
              <span className="detail-icon">🛣️</span>
              <span>{ride.distance_km} km</span>
            </div>
            <div className="detail-item">
              <span className="detail-icon">⏱️</span>
              <span>{ride.duration_minutes} min</span>
            </div>
            <div className="detail-item fare">
              <span className="detail-icon">💰</span>
              <span>₹{ride.total_fare.toFixed(2)}</span>
            </div>
          </div>

          {ride.driver_name && (
            <div className="ride-driver">
              <span>👤</span> Driver: {ride.driver_name}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default RideHistory;

