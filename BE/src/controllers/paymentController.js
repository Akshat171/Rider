const paymentService = require('../services/payment/paymentService');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { HttpStatus } = require('../config/constants');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

class PaymentController {
  /**
   * POST /v1/payments - Trigger payment flow with Stripe
   */
  createPayment = asyncHandler(async (req, res) => {
    const { trip_id, rider_id, amount, payment_method, idempotency_key } = req.body;

    const payment = await paymentService.createPayment({
      trip_id,
      rider_id,
      amount,
      payment_method,
      idempotency_key
    });

    res.status(HttpStatus.CREATED).json({
      success: true,
      message: 'Payment initiated successfully',
      data: payment
    });
  });

  /**
   * POST /v1/payments/create-intent - Create payment intent for frontend
   */
  createPaymentIntent = asyncHandler(async (req, res) => {
    const { trip_id, rider_id } = req.body;

    const paymentIntent = await paymentService.createPaymentIntent(trip_id, rider_id);

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Payment intent created successfully',
      data: paymentIntent
    });
  });

  /**
   * POST /v1/payments/webhook - Stripe webhook endpoint
   */
  handleWebhook = asyncHandler(async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      throw new AppError('Webhook secret not configured', HttpStatus.INTERNAL_SERVER_ERROR);
    }

    let event;

    try {
      // Verify webhook signature
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.error('⚠️  Webhook signature verification failed:', err.message);
      throw new AppError(`Webhook Error: ${err.message}`, HttpStatus.BAD_REQUEST);
    }

    console.log(`✅ Received webhook event: ${event.type}`);

    // Handle the event
    await paymentService.handleWebhook(event);

    // Return a response to acknowledge receipt of the event
    res.status(HttpStatus.OK).json({ received: true });
  });

  /**
   * GET /v1/payments/:id - Get payment by ID
   */
  getPayment = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const payment = await paymentService.getPaymentById(id);

    res.status(HttpStatus.OK).json({
      success: true,
      data: payment
    });
  });

  /**
   * GET /v1/payments/trip/:tripId - Get payments for a trip
   */
  getPaymentsByTrip = asyncHandler(async (req, res) => {
    const { tripId } = req.params;

    const payments = await paymentService.getPaymentsByTripId(tripId);

    res.status(HttpStatus.OK).json({
      success: true,
      data: payments
    });
  });

  /**
   * POST /v1/payments/:id/refund - Refund a payment
   */
  refundPayment = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { reason } = req.body;

    const result = await paymentService.refundPayment(id, reason);

    res.status(HttpStatus.OK).json({
      success: true,
      message: result.message,
      data: result
    });
  });
}

module.exports = new PaymentController();