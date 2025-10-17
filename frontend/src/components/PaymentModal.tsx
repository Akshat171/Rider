import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js';
import './PaymentModal.css';

// Initialize Stripe (use your publishable key)
const stripePromise = loadStripe(process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY || '');

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  tripId: string;
  amount: number;
  fareBreakdown: {
    baseFare: number;
    distanceFare: number;
    timeFare: number;
    totalFare: number;
  };
  onPaymentSuccess: () => void;
}

interface PaymentFormProps {
  tripId: string;
  amount: number;
  onSuccess: () => void;
  onClose: () => void;
}

const PaymentForm: React.FC<PaymentFormProps> = ({
  tripId,
  amount,
  onSuccess,
  onClose
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/payment/success`,
        },
        redirect: 'if_required',
      });

      if (error) {
        setErrorMessage(error.message || 'Payment failed');
        setIsProcessing(false);
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        console.log('✅ Payment successful:', paymentIntent.id);
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred');
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="payment-form">
      <PaymentElement />
      
      {errorMessage && (
        <div className="payment-error">
          <span>❌</span> {errorMessage}
        </div>
      )}

      <div className="payment-actions">
        <button
          type="button"
          onClick={onClose}
          className="btn-cancel"
          disabled={isProcessing}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!stripe || isProcessing}
          className="btn-pay"
        >
          {isProcessing ? 'Processing...' : `Pay ₹${amount.toFixed(2)}`}
        </button>
      </div>
    </form>
  );
};

const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  tripId,
  amount,
  fareBreakdown,
  onPaymentSuccess
}) => {
  const [clientSecret, setClientSecret] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isOpen && tripId) {
      // Fetch payment intent from backend
      fetchPaymentIntent();
    }
  }, [isOpen, tripId]);

  const fetchPaymentIntent = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:3000/v1'}/payments/create-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          trip_id: tripId,
          rider_id: JSON.parse(localStorage.getItem('user') || '{}').id
        })
      });

      const data = await response.json();
      
      if (data.success && data.data.client_secret) {
        setClientSecret(data.data.client_secret);
      } else {
        throw new Error(data.error?.message || 'Failed to initialize payment');
      }
    } catch (error: any) {
      console.error('Error fetching payment intent:', error);
      alert('Failed to initialize payment: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const appearance = {
    theme: 'stripe' as const,
    variables: {
      colorPrimary: '#007bff',
    }
  };

  const options = {
    clientSecret,
    appearance
  };

  return (
    <div className="payment-modal-overlay">
      <div className="payment-modal">
        <div className="payment-modal-header">
          <h2>💳 Payment for Trip</h2>
          <button onClick={onClose} className="close-btn">×</button>
        </div>

        <div className="payment-modal-body">
          <div className="fare-summary">
            <h3>Fare Breakdown</h3>
            <div className="fare-item">
              <span>Base Fare:</span>
              <span>₹{fareBreakdown.baseFare.toFixed(2)}</span>
            </div>
            <div className="fare-item">
              <span>Distance Charge:</span>
              <span>₹{fareBreakdown.distanceFare.toFixed(2)}</span>
            </div>
            <div className="fare-item">
              <span>Time Charge:</span>
              <span>₹{fareBreakdown.timeFare.toFixed(2)}</span>
            </div>
            <div className="fare-total">
              <span>Total Amount:</span>
              <span>₹{fareBreakdown.totalFare.toFixed(2)}</span>
            </div>
          </div>

          <div className="payment-section">
            {isLoading ? (
              <div className="payment-loading">
                <div className="spinner"></div>
                <p>Initializing payment...</p>
              </div>
            ) : clientSecret ? (
              <Elements stripe={stripePromise} options={options}>
                <PaymentForm
                  tripId={tripId}
                  amount={amount}
                  onSuccess={onPaymentSuccess}
                  onClose={onClose}
                />
              </Elements>
            ) : (
              <div className="payment-error">
                Failed to load payment form. Please try again.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;

