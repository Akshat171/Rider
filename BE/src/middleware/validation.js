const { body, param, validationResult } = require('express-validator');
const { AppError } = require('./errorHandler');
const { HttpStatus, VehicleTier } = require('../config/constants');
const { isValidCoordinates } = require('../utils/helpers');

// Validate request and throw error if validation fails
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      errors: errors.array()
    });
  }
  next();
};

// Custom validator for coordinates
const isValidLocation = (value) => {
  if (!value || typeof value !== 'object') {
    throw new Error('Location must be an object with latitude and longitude');
  }
  
  const { latitude, longitude } = value;
  
  if (!isValidCoordinates(latitude, longitude)) {
    throw new Error('Invalid coordinates');
  }
  
  return true;
};

// Validation rules for different endpoints
const validationRules = {
  createRide: [
    // rider_id is now optional - it will be extracted from JWT token if authenticated
    // For demo mode, it can be provided in the body
    body('rider_id').optional().isUUID().withMessage('Rider ID must be a valid UUID'),
    body('pickup_location').custom(isValidLocation).withMessage('Valid pickup location required'),
    body('pickup_address').trim().notEmpty().withMessage('Pickup address is required'),
    body('destination_location').custom(isValidLocation).withMessage('Valid destination location required'),
    body('destination_address').trim().notEmpty().withMessage('Destination address is required'),
    body('vehicle_tier')
      .isIn(Object.values(VehicleTier))
      .withMessage(`Vehicle tier must be one of: ${Object.values(VehicleTier).join(', ')}`),
    body('payment_method').trim().notEmpty().withMessage('Payment method is required'),
    body('idempotency_key').optional().isString()
  ],

  getRide: [
    param('id').isUUID().withMessage('Invalid ride ID')
  ],

  updateLocation: [
    param('id').isUUID().withMessage('Invalid driver ID'),
    body('location').custom(isValidLocation).withMessage('Valid location required'),
    body('speed').optional().isFloat({ min: 0 }).withMessage('Speed must be a positive number'),
    body('heading').optional().isInt({ min: 0, max: 359 }).withMessage('Heading must be between 0-359'),
    body('accuracy').optional().isFloat({ min: 0 }).withMessage('Accuracy must be a positive number'),
    body('request_id').optional().isString().withMessage('Request ID must be a string')
  ],

  acceptRide: [
    param('id').isUUID().withMessage('Invalid driver ID'),
    body('ride_id').isUUID().withMessage('Invalid ride ID')
  ],

  markArrived: [
    param('id').isUUID().withMessage('Invalid driver ID'),
    body('ride_id').isUUID().withMessage('Invalid ride ID')
  ],

  endTrip: [
    param('id').isUUID().withMessage('Invalid trip ID'),
    body('end_location').custom(isValidLocation).withMessage('Valid end location required'),
    body('distance_km').isFloat({ min: 0 }).withMessage('Distance must be a positive number'),
    body('duration_minutes').isInt({ min: 1 }).withMessage('Duration must be at least 1 minute')
  ],

  createPayment: [
    body('trip_id').isUUID().withMessage('Invalid trip ID'),
    body('rider_id').isUUID().withMessage('Invalid rider ID'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
    body('payment_method').trim().notEmpty().withMessage('Payment method is required'),
    body('idempotency_key').notEmpty().withMessage('Idempotency key is required')
  ],

  // Authentication validations
  register: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('phone').isMobilePhone().withMessage('Valid phone number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('first_name').trim().notEmpty().withMessage('First name is required'),
    body('last_name').trim().notEmpty().withMessage('Last name is required'),
    body('role').isIn(['RIDER', 'DRIVER']).withMessage('Role must be RIDER or DRIVER'),
    // Driver specific fields (conditional)
    body('license_number').if(body('role').equals('DRIVER')).notEmpty().withMessage('License number is required for drivers'),
    body('vehicle_tier').if(body('role').equals('DRIVER')).isIn(Object.values(VehicleTier)).withMessage('Valid vehicle tier is required for drivers'),
    body('vehicle_plate').if(body('role').equals('DRIVER')).notEmpty().withMessage('Vehicle plate is required for drivers')
  ],

  login: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
  ],

  // Trip management validations
  startTrip: [
    body('ride_id').isUUID().withMessage('Invalid ride ID'),
    body('driver_id').isUUID().withMessage('Invalid driver ID')
  ]
};

module.exports = {
  validate,
  validationRules
};