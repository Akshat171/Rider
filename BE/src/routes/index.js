const express = require('express');
const authController = require('../controllers/authController');
const geocodingController = require('../controllers/geocodingController');
const rideController = require('../controllers/rideController');
const driverController = require('../controllers/driverController');
const tripController = require('../controllers/tripController');
const paymentController = require('../controllers/paymentController');
const { validationRules, validate } = require('../middleware/validation');
const { apiLimiter, strictLimiter, locationLimiter } = require('../middleware/rateLimiter');
const { verifyToken, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Apply general rate limiter to all routes
router.use(apiLimiter);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// ============================================
// AUTHENTICATION ROUTES
// ============================================

// Register new user (Rider or Driver)
router.post(
  '/auth/register',
  strictLimiter,
  validationRules.register,
  validate,
  authController.register
);

// Login
router.post(
  '/auth/login',
  strictLimiter,
  validationRules.login,
  validate,
  authController.login
);

// Logout (optional authentication - gracefully handles if driver is logged in)
router.post(
  '/auth/logout',
  optionalAuth,
  authController.logout
);

// Get current user profile
router.get(
  '/auth/me',
  verifyToken,
  authController.getProfile
);

// ============================================
// GEOCODING ROUTES (Maps Integration)
// ============================================

// Search places (autocomplete)
router.get(
  '/geocoding/search',
  geocodingController.searchPlaces
);

// Reverse geocode (coordinates to address)
router.get(
  '/geocoding/reverse',
  geocodingController.reverseGeocode
);

// Get route with polyline
router.post(
  '/geocoding/route',
  geocodingController.getRoute
);

// ============================================
// 6 CORE APIs (As per requirements)
// ============================================

// 1. POST /v1/rides - Create a ride request (requires authentication)
router.post(
  '/rides',
  strictLimiter,
  verifyToken, // User must be authenticated
  validationRules.createRide,
  validate,
  rideController.createRide
);

// 2. GET /v1/rides/:id - Get ride status
router.get(
  '/rides/:id',
  validationRules.getRide,
  validate,
  rideController.getRideById
);

// 3. POST /v1/drivers/:id/location - Send driver location updates
router.post(
  '/drivers/:id/location',
  locationLimiter,
  validationRules.updateLocation,
  validate,
  driverController.updateLocation
);

// 4. POST /v1/drivers/:id/accept - Accept ride assignment
router.post(
  '/drivers/:id/accept',
  validationRules.acceptRide,
  validate,
  driverController.acceptRide
);

// 5. POST /v1/trips/:id/end - End trip and trigger fare calculation
router.post(
  '/trips/:id/end',
  validationRules.endTrip,
  validate,
  tripController.endTrip
);

// 6. POST /v1/payments - Trigger payment flow
router.post(
  '/payments',
  validationRules.createPayment,
  validate,
  paymentController.createPayment
);

// POST /v1/payments/create-intent - Create payment intent for frontend
router.post(
  '/payments/create-intent',
  verifyToken,
  paymentController.createPaymentIntent
);

// POST /v1/payments/webhook - Stripe webhook
router.post(
  '/payments/webhook',
  paymentController.handleWebhook
);

// GET /v1/payments/:id - Get payment by ID
router.get(
  '/payments/:id',
  verifyToken,
  paymentController.getPayment
);

// GET /v1/payments/trip/:tripId - Get payments for a trip
router.get(
  '/payments/trip/:tripId',
  verifyToken,
  paymentController.getPaymentsByTrip
);

// ============================================
// ADDITIONAL TRIP MANAGEMENT ROUTES
// ============================================

// POST /v1/trips/start - Start a trip
router.post(
  '/trips/start',
  validationRules.startTrip,
  validate,
  tripController.startTrip
);

// GET /v1/trips/:id - Get trip details
router.get(
  '/trips/:id',
  tripController.getTripById
);

// GET /v1/rides/:rideId/trip - Get trip by ride ID
router.get(
  '/rides/:rideId/trip',
  tripController.getTripByRideId
);

// POST /v1/trips/:id/pause - Pause trip
router.post(
  '/trips/:id/pause',
  tripController.pauseTrip
);

// POST /v1/trips/:id/resume - Resume trip
router.post(
  '/trips/:id/resume',
  tripController.resumeTrip
);

// ============================================
// DRIVER STATUS ROUTES
// ============================================

// POST /v1/drivers/:id/arrived - Mark driver as arrived at pickup
router.post(
  '/drivers/:id/arrived',
  validationRules.markArrived,
  validate,
  driverController.markArrived
);

module.exports = router;