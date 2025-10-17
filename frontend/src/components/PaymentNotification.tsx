import React, { useEffect } from 'react';
import './PaymentNotification.css';

interface PaymentNotificationProps {
  isVisible: boolean;
  amount: number;
  transactionId: string;
  onClose: () => void;
}

const PaymentNotification: React.FC<PaymentNotificationProps> = ({
  isVisible,
  amount,
  transactionId,
  onClose
}) => {
  useEffect(() => {
    if (isVisible) {
      // Auto-close after 5 seconds
      const timer = setTimeout(() => {
        onClose();
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  if (!isVisible) return null;

  return (
    <div className="payment-notification-container">
      <div className="payment-notification">
        <button className="notification-close" onClick={onClose}>×</button>
        
        <div className="notification-icon">
          <span className="icon-circle">
            <span className="icon-inner">💰</span>
          </span>
        </div>

        <div className="notification-content">
          <h3>Payment Received!</h3>
          <div className="notification-amount">₹{amount.toFixed(2)}</div>
          <p className="notification-message">
            The payment has been successfully processed
          </p>
          <div className="notification-transaction">
            <span className="transaction-label">Transaction ID:</span>
            <span className="transaction-id">{transactionId.substring(0, 20)}...</span>
          </div>
        </div>

        <div className="notification-progress">
          <div className="progress-bar"></div>
        </div>
      </div>
    </div>
  );
};

export default PaymentNotification;

