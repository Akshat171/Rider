const rateLimit = require('express-rate-limit');
const { HttpStatus } = require('../config/constants');

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    success: false,
    error: {
      message: 'Too many requests from this IP, please try again later.',
      statusCode: HttpStatus.TOO_MANY_REQUESTS
    }
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skipSuccessfulRequests: false,
});

// Strict rate limiter for sensitive endpoints (like ride creation)
const strictLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 5, // Limit each IP to 5 requests per minute
  message: {
    success: false,
    error: {
      message: 'Too many requests, please slow down.',
      statusCode: HttpStatus.TOO_MANY_REQUESTS
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Location update rate limiter (more lenient for real-time updates)
const locationLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // 1 update per second
  message: {
    success: false,
    error: {
      message: 'Location updates too frequent.',
      statusCode: HttpStatus.TOO_MANY_REQUESTS
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

// Authentication rate limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per 15 minutes
  message: {
    success: false,
    error: {
      message: 'Too many authentication attempts, please try again later.',
      statusCode: HttpStatus.TOO_MANY_REQUESTS
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  apiLimiter,
  strictLimiter,
  locationLimiter,
  authLimiter
};

