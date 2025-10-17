// Enums
const UserRole = {
    RIDER: 'RIDER',
    DRIVER: 'DRIVER',
    ADMIN: 'ADMIN'
  };
  
  const RideStatus = {
    SEARCHING: 'SEARCHING',
    DRIVER_ASSIGNED: 'DRIVER_ASSIGNED',
    DRIVER_ARRIVED: 'DRIVER_ARRIVED',
    TRIP_STARTED: 'TRIP_STARTED',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    NO_DRIVERS_AVAILABLE: 'NO_DRIVERS_AVAILABLE'
  };
  
  const TripStatus = {
    ACTIVE: 'ACTIVE',
    PAUSED: 'PAUSED',
    RESUMED: 'RESUMED',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED'
  };
  
  const PaymentStatus = {
    PENDING: 'PENDING',
    PROCESSING: 'PROCESSING',
    COMPLETED: 'COMPLETED',
    FAILED: 'FAILED',
    REFUNDED: 'REFUNDED'
  };
  
  const DriverStatus = {
    OFFLINE: 'OFFLINE',
    ONLINE: 'ONLINE',
    BUSY: 'BUSY'
  };
  
  const VehicleTier = {
    ECONOMY: 'ECONOMY',
    PREMIUM: 'PREMIUM',
    LUXURY: 'LUXURY',
    XL: 'XL'
  };
  
  // WebSocket Events
  const WebSocketEvents = {
    DRIVER_LOCATION_UPDATE: 'driver:location:update',
    RIDE_REQUESTED: 'ride:requested',
    DRIVER_MATCHED: 'ride:driver:matched',
    DRIVER_ARRIVED: 'ride:driver:arrived',
    TRIP_STARTED: 'trip:started',
    TRIP_ENDED: 'trip:ended',
    PAYMENT_COMPLETED: 'payment:completed',
    RIDE_CANCELLED: 'ride:cancelled',
    NOTIFICATION: 'notification'
  };
  
  // Cache Keys
  const CacheKeys = {
    DRIVER_LOCATION: (driverId) => `driver:location:${driverId}`,
    DRIVER_STATUS: (driverId) => `driver:status:${driverId}`,
    RIDE_DETAILS: (rideId) => `ride:${rideId}`,
    AVAILABLE_DRIVERS: 'drivers:available',
    DRIVER_LOCATIONS_GEO: 'drivers:locations:geo',
    IDEMPOTENCY_KEY: (requestId) => `idempotency:${requestId}`
  };
  
  // Cache TTLs (in seconds)
  const CacheTTL = {
    DRIVER_LOCATION: 60,
    RIDE_DETAILS: 300,
    DRIVER_STATUS: 30,
    IDEMPOTENCY: 86400 // 24 hours
  };
  
  // Business Rules
  const BusinessRules = {
    DRIVER_SEARCH_RADIUS_KM: parseFloat(process.env.DRIVER_SEARCH_RADIUS_KM || 5),
    DRIVER_OFFER_TIMEOUT_SEC: parseInt(process.env.DRIVER_OFFER_TIMEOUT_SEC || 15),
    MAX_DRIVER_OFFERS: parseInt(process.env.MAX_DRIVER_OFFERS || 3),
    
    // Fare rates by tier
    FARE_RATES: {
      [VehicleTier.ECONOMY]: {
        BASE: parseFloat(process.env.BASE_FARE_ECONOMY || 50),
        PER_KM: parseFloat(process.env.PER_KM_RATE_ECONOMY || 10),
        PER_MINUTE: parseFloat(process.env.PER_MINUTE_RATE_ECONOMY || 2)
      },
      [VehicleTier.PREMIUM]: {
        BASE: parseFloat(process.env.BASE_FARE_PREMIUM || 100),
        PER_KM: parseFloat(process.env.PER_KM_RATE_PREMIUM || 15),
        PER_MINUTE: parseFloat(process.env.PER_MINUTE_RATE_PREMIUM || 3)
      },
      [VehicleTier.LUXURY]: {
        BASE: parseFloat(process.env.BASE_FARE_LUXURY || 200),
        PER_KM: parseFloat(process.env.PER_KM_RATE_LUXURY || 25),
        PER_MINUTE: parseFloat(process.env.PER_MINUTE_RATE_LUXURY || 5)
      },
      [VehicleTier.XL]: {
        BASE: 150,
        PER_KM: 18,
        PER_MINUTE: 4
      }
    }
  };
  
  // HTTP Status Codes
  const HttpStatus = {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503
  };
  
  // Error Messages
  const ErrorMessages = {
    INVALID_INPUT: 'Invalid input provided',
    UNAUTHORIZED: 'Unauthorized access',
    NOT_FOUND: 'Resource not found',
    ALREADY_EXISTS: 'Resource already exists',
    INTERNAL_ERROR: 'Internal server error',
    NO_DRIVERS_AVAILABLE: 'No drivers available in your area',
    RIDE_NOT_FOUND: 'Ride not found',
    DRIVER_NOT_FOUND: 'Driver not found',
    TRIP_NOT_FOUND: 'Trip not found',
    PAYMENT_FAILED: 'Payment processing failed',
    IDEMPOTENCY_CONFLICT: 'Duplicate request detected'
  };
  
  module.exports = {
    UserRole,
    RideStatus,
    TripStatus,
    PaymentStatus,
    DriverStatus,
    VehicleTier,
    WebSocketEvents,
    CacheKeys,
    CacheTTL,
    BusinessRules,
    HttpStatus,
    ErrorMessages
  };