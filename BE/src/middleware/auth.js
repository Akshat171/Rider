const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');
const { HttpStatus, UserRole } = require('../config/constants');

// Verify JWT token
const verifyToken = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1]; // Bearer <token>
    
    if (!token) {
      throw new AppError('No token provided', HttpStatus.UNAUTHORIZED);
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      throw new AppError('Invalid token', HttpStatus.UNAUTHORIZED);
    }
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Token expired', HttpStatus.UNAUTHORIZED);
    }
    throw error;
  }
};

// Check if user has required role
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw new AppError('Authentication required', HttpStatus.UNAUTHORIZED);
    }

    if (!roles.includes(req.user.role)) {
      throw new AppError('Insufficient permissions', HttpStatus.FORBIDDEN);
    }

    next();
  };
};

// Generate JWT token
const generateToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '24h'
  });
};

// Optional auth - doesn't throw error if no token
const optionalAuth = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
    }
  } catch (error) {
    // Ignore errors for optional auth
  }
  next();
};

module.exports = {
  verifyToken,
  requireRole,
  generateToken,
  optionalAuth
};