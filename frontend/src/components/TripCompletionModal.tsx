import React from 'react';
import './TripCompletionModal.css';

interface TripCompletionModalProps {
  isOpen: boolean;
  tripData: {
    distance_km: number;
    duration_minutes: number;
    pickup_address: string;
    destination_address: string;
    driver_name?: string;
    total_fare: number;
    fare_breakdown: {
      baseFare: number;
      distanceFare: number;
      timeFare: number;
      totalFare: number;
    };
  };
  onProceedToPayment: () => void;
}

const TripCompletionModal: React.FC<TripCompletionModalProps> = ({
  isOpen,
  tripData,
  onProceedToPayment
}) => {
  if (!isOpen) return null;

  return (
    <div className="trip-completion-overlay">
      <div className="trip-completion-modal">
        <div className="completion-header">
          <div className="completion-icon">🎉</div>
          <h2>Trip Completed!</h2>
          <p className="completion-subtitle">Thank you for riding with us</p>
        </div>

        <div className="trip-summary">
          <h3>Trip Summary</h3>
          
          <div className="summary-item">
            <span className="summary-icon">📍</span>
            <div className="summary-content">
              <label>From</label>
              <p>{tripData.pickup_address}</p>
            </div>
          </div>

          <div className="summary-item">
            <span className="summary-icon">🎯</span>
            <div className="summary-content">
              <label>To</label>
              <p>{tripData.destination_address}</p>
            </div>
          </div>

          {tripData.driver_name && (
            <div className="summary-item">
              <span className="summary-icon">👤</span>
              <div className="summary-content">
                <label>Driver</label>
                <p>{tripData.driver_name}</p>
              </div>
            </div>
          )}

          <div className="summary-stats">
            <div className="stat-item">
              <span className="stat-icon">🛣️</span>
              <div>
                <label>Distance</label>
                <p>{tripData.distance_km} km</p>
              </div>
            </div>
            <div className="stat-item">
              <span className="stat-icon">⏱️</span>
              <div>
                <label>Duration</label>
                <p>{tripData.duration_minutes} min</p>
              </div>
            </div>
          </div>
        </div>

        <div className="fare-breakdown-section">
          <h3>Fare Breakdown</h3>
          <div className="fare-details">
            <div className="fare-row">
              <span>Base Fare</span>
              <span>₹{tripData.fare_breakdown.baseFare.toFixed(2)}</span>
            </div>
            <div className="fare-row">
              <span>Distance Charge ({tripData.distance_km} km)</span>
              <span>₹{tripData.fare_breakdown.distanceFare.toFixed(2)}</span>
            </div>
            <div className="fare-row">
              <span>Time Charge ({tripData.duration_minutes} min)</span>
              <span>₹{tripData.fare_breakdown.timeFare.toFixed(2)}</span>
            </div>
            <div className="fare-divider"></div>
            <div className="fare-total">
              <span>Total Amount</span>
              <span>₹{tripData.fare_breakdown.totalFare.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="completion-actions">
          <button
            className="btn-proceed-payment"
            onClick={onProceedToPayment}
          >
            Proceed to Payment →
          </button>
          <p className="payment-info">
            💳 Secure payment powered by Stripe
          </p>
        </div>
      </div>
    </div>
  );
};

export default TripCompletionModal;

