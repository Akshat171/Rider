const paymentRepository = require('../../repositories/paymentRepository');
const tripRepository = require('../../repositories/tripRepository');
const { AppError } = require('../../middleware/errorHandler');
const { PaymentStatus, HttpStatus, ErrorMessages } = require('../../config/constants');
const { retryWithBackoff } = require('../../utils/helpers');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

class PaymentService {
  /**
   * Initiate payment for a trip
   */
  async createPayment(paymentData) {
    const { trip_id, rider_id, amount, payment_method, idempotency_key } = paymentData;

    // Check idempotency
    const existingPayment = await paymentRepository.findByIdempotencyKey(idempotency_key);
    if (existingPayment) {
      return existingPayment;
    }

    // Verify trip exists and is completed
    const trip = await tripRepository.findById(trip_id);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (trip.rider_id !== rider_id) {
      throw new AppError('Trip does not belong to this rider', HttpStatus.FORBIDDEN);
    }

    // Verify amount matches trip fare
    if (Math.abs(trip.total_fare - amount) > 0.01) {
      throw new AppError('Payment amount does not match trip fare', HttpStatus.BAD_REQUEST);
    }

    // Create payment record
    const payment = await paymentRepository.create({
      trip_id,
      rider_id,
      amount,
      payment_method,
      payment_provider: 'stripe',
      idempotency_key
    });

    // Process payment asynchronously
    this.processPayment(payment.id).catch(err => {
      console.error('Payment processing failed:', err);
    });

    return payment;
  }

  /**
   * Process payment with Stripe
   */
  async processPayment(paymentId) {
    try {
      const payment = await paymentRepository.findById(paymentId);

      if (!payment) {
        throw new Error('Payment not found');
      }

      // Update to processing
      await paymentRepository.updateStatus(paymentId, PaymentStatus.PROCESSING);

      // Process payment with Stripe
      const result = await this.processStripePayment(payment);

      if (result.success) {
        await paymentRepository.updateStatus(
          paymentId,
          PaymentStatus.COMPLETED,
          result.transaction_id
        );

        // Notify driver via WebSocket about payment completion
        if (global.socketHandler) {
          const trip = await tripRepository.findById(payment.trip_id);
          const driverRepository = require('../../repositories/driverRepository');
          const driver = await driverRepository.findById(trip.driver_id);
          
          if (driver) {
            global.socketHandler.notifyPaymentCompletedToDriver(
              driver.user_id,
              trip.driver_id,
              {
                amount: payment.amount,
                payment_id: payment.id,
                transaction_id: result.transaction_id,
                trip_id: payment.trip_id
              }
            );
          }
        }

        return { success: true, payment_id: paymentId, transaction_id: result.transaction_id };
      } else {
        await paymentRepository.updateStatus(paymentId, PaymentStatus.FAILED);
        return { success: false, error: result.error };
      }
    } catch (error) {
      console.error('Payment processing error:', error);

      // Retry logic with exponential backoff
      const payment = await paymentRepository.findById(paymentId);

      if (payment && payment.retry_count < 3) {
        await paymentRepository.incrementRetryCount(paymentId);

        // Retry after delay
        setTimeout(() => {
          this.processPayment(paymentId).catch(console.error);
        }, Math.pow(2, payment.retry_count) * 1000);
      } else {
        await paymentRepository.updateStatus(paymentId, PaymentStatus.FAILED);
      }

      throw error;
    }
  }

  /**
   * Process payment using Stripe Payment Intents API
   */
  async processStripePayment(payment) {
    try {
      // Convert amount to smallest currency unit (paise for INR)
      const amountInPaise = Math.round(payment.amount * 100);

      // Create PaymentIntent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountInPaise,
        currency: 'inr',
        payment_method: payment.payment_method, // payment_method_id from frontend
        confirm: true, // Confirm the payment immediately
        automatic_payment_methods: {
          enabled: true,
          allow_redirects: 'never'
        },
        metadata: {
          trip_id: payment.trip_id,
          rider_id: payment.rider_id,
          payment_id: payment.id
        },
        description: `Payment for trip ${payment.trip_id}`
      });

      if (paymentIntent.status === 'succeeded') {
        return {
          success: true,
          transaction_id: paymentIntent.id
        };
      } else if (paymentIntent.status === 'requires_action') {
        // 3D Secure or other authentication required
        return {
          success: false,
          error: 'Payment requires additional authentication',
          requires_action: true,
          client_secret: paymentIntent.client_secret
        };
      } else {
        return {
          success: false,
          error: paymentIntent.last_payment_error?.message || 'Payment failed'
        };
      }
    } catch (error) {
      console.error('Stripe payment error:', error);
      return {
        success: false,
        error: error.message || 'Payment processing failed'
      };
    }
  }

  /**
   * Create Payment Intent (for frontend confirmation)
   */
  async createPaymentIntent(tripId, riderId) {
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (trip.rider_id !== riderId) {
      throw new AppError('Trip does not belong to this rider', HttpStatus.FORBIDDEN);
    }

    const amountInPaise = Math.round(trip.total_fare * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInPaise,
      currency: 'inr',
      automatic_payment_methods: {
        enabled: true
      },
      metadata: {
        trip_id: tripId,
        rider_id: riderId
      },
      description: `Payment for trip ${tripId}`
    });

    return {
      client_secret: paymentIntent.client_secret,
      amount: trip.total_fare
    };
  }

  /**
   * Handle Stripe webhook events
   */
  async handleWebhook(event) {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentSuccess(event.data.object);
        break;

      case 'payment_intent.payment_failed':
        await this.handlePaymentFailure(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  }

  /**
   * Handle successful payment webhook
   */
  async handlePaymentSuccess(paymentIntent) {
    const { trip_id, payment_id } = paymentIntent.metadata;

    if (payment_id) {
      await paymentRepository.updateStatus(
        payment_id,
        PaymentStatus.COMPLETED,
        paymentIntent.id
      );

      // Notify driver via WebSocket
      if (global.socketHandler && trip_id) {
        const trip = await tripRepository.findById(trip_id);
        const driverRepository = require('../../repositories/driverRepository');
        const driver = await driverRepository.findById(trip.driver_id);
        
        if (driver) {
          global.socketHandler.notifyPaymentCompletedToDriver(
            driver.user_id,
            trip.driver_id,
            {
              amount: paymentIntent.amount / 100,
              payment_id,
              transaction_id: paymentIntent.id,
              trip_id
            }
          );
        }
      }

      console.log(`✅ Payment completed for trip ${trip_id}`);
    }
  }

  /**
   * Handle failed payment webhook
   */
  async handlePaymentFailure(paymentIntent) {
    const { payment_id } = paymentIntent.metadata;

    if (payment_id) {
      await paymentRepository.updateStatus(payment_id, PaymentStatus.FAILED);
      console.error(`❌ Payment failed for payment ${payment_id}`);
    }
  }

  /**
   * Get payment by ID
   */
  async getPaymentById(paymentId) {
    const payment = await paymentRepository.findById(paymentId);
    if (!payment) {
      throw new AppError('Payment not found', HttpStatus.NOT_FOUND);
    }
    return payment;
  }

  /**
   * Get payments for a trip
   */
  async getPaymentsByTripId(tripId) {
    return await paymentRepository.findByTripId(tripId);
  }

  /**
   * Refund payment
   */
  async refundPayment(paymentId, reason) {
    const payment = await paymentRepository.findById(paymentId);
    
    if (!payment) {
      throw new AppError('Payment not found', HttpStatus.NOT_FOUND);
    }

    if (payment.status !== PaymentStatus.COMPLETED) {
      throw new AppError('Only completed payments can be refunded', HttpStatus.BAD_REQUEST);
    }

    // Process refund with provider (mock)
    const refundResult = await this.mockRefundProvider(payment);

    if (refundResult.success) {
      await paymentRepository.updateStatus(paymentId, PaymentStatus.REFUNDED);
      return { success: true, message: 'Refund processed successfully' };
    } else {
      throw new AppError('Refund processing failed', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Mock refund provider
   */
  async mockRefundProvider(payment) {
    await new Promise(resolve => setTimeout(resolve, 500));
    return { success: true };
  }
}

module.exports = new PaymentService();