const { v4: uuidv4 } = require('uuid');
const { BusinessRules } = require('../config/constants');

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of first point
 * @param {number} lon1 - Longitude of first point
 * @param {number} lat2 - Latitude of second point
 * @param {number} lon2 - Longitude of second point
 * @returns {number} Distance in kilometers
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

/**
 * Calculate estimated fare for a ride
 * @param {string} tier - Vehicle tier
 * @param {number} distanceKm - Distance in kilometers
 * @param {number} durationMin - Duration in minutes
 * @param {number} surgeMultiplier - Surge multiplier (default 1.0)
 * @returns {number} Estimated fare
 */
function calculateFare(tier, distanceKm, durationMin, surgeMultiplier = 1.0) {
  const rates = BusinessRules.FARE_RATES[tier];
  if (!rates) {
    throw new Error(`Invalid vehicle tier: ${tier}`);
  }

  const baseFare = rates.BASE;
  const distanceFare = distanceKm * rates.PER_KM;
  const timeFare = durationMin * rates.PER_MINUTE;
  
  const totalBeforeSurge = baseFare + distanceFare + timeFare;
  const surgeAmount = totalBeforeSurge * (surgeMultiplier - 1.0);
  
  return {
    baseFare,
    distanceFare: parseFloat(distanceFare.toFixed(2)),
    timeFare: parseFloat(timeFare.toFixed(2)),
    surgeAmount: parseFloat(surgeAmount.toFixed(2)),
    totalFare: parseFloat((totalBeforeSurge + surgeAmount).toFixed(2))
  };
}

/**
 * Generate a unique idempotency key
 * @returns {string} UUID v4
 */
function generateIdempotencyKey() {
  return uuidv4();
}

/**
 * Validate coordinates
 * @param {number} latitude 
 * @param {number} longitude 
 * @returns {boolean}
 */
function isValidCoordinates(latitude, longitude) {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180
  );
}

/**
 * Parse PostgreSQL Point geometry to {latitude, longitude}
 * @param {string|object} point - PostGIS point or string
 * @returns {object} {latitude, longitude}
 */
function parsePoint(point) {
  if (!point) return null;
  
  // If it's already an object with coordinates
  if (typeof point === 'object' && point.coordinates) {
    return {
      longitude: point.coordinates[0],
      latitude: point.coordinates[1]
    };
  }
  
  // If it's a string like "POINT(lng lat)" or "(lng,lat)"
  if (typeof point === 'string') {
    // Remove POINT wrapper if exists
    const cleaned = point.replace(/POINT\s*\(/i, '').replace(/\)$/, '');
    const coords = cleaned.split(/[\s,]+/).map(parseFloat);
    
    if (coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1])) {
      return {
        longitude: coords[0],
        latitude: coords[1]
      };
    }
  }
  
  // If it has x and y properties (PostGIS format)
  if (point.x !== undefined && point.y !== undefined) {
    return {
      longitude: parseFloat(point.x),
      latitude: parseFloat(point.y)
    };
  }
  
  // If it already has latitude/longitude
  if (point.latitude !== undefined && point.longitude !== undefined) {
    return {
      latitude: parseFloat(point.latitude),
      longitude: parseFloat(point.longitude)
    };
  }
  
  return null;
}

/**
 * Format location for PostgreSQL PostGIS
 * @param {number} latitude 
 * @param {number} longitude 
 * @returns {string} PostGIS format
 */
function formatLocationForDB(latitude, longitude) {
  return `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`;
}

/**
 * Calculate ETA based on distance
 * @param {number} distanceKm - Distance in kilometers
 * @param {number} avgSpeedKmh - Average speed in km/h (default 30)
 * @returns {number} ETA in minutes
 */
function calculateETA(distanceKm, avgSpeedKmh = 30) {
  return Math.ceil((distanceKm / avgSpeedKmh) * 60);
}

/**
 * Retry async function with exponential backoff
 * @param {Function} fn - Async function to retry
 * @param {number} maxRetries - Maximum number of retries
 * @param {number} delayMs - Initial delay in milliseconds
 * @returns {Promise<any>}
 */
async function retryWithBackoff(fn, maxRetries = 3, delayMs = 1000) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries - 1) {
        throw error;
      }
      const delay = delayMs * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

/**
 * Sanitize user input
 * @param {string} input 
 * @returns {string}
 */
function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  return input.trim().replace(/[<>]/g, '');
}

/**
 * Check if request is from same origin
 * @param {Request} req 
 * @returns {boolean}
 */
function isSameOrigin(req) {
  const origin = req.get('origin');
  const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',');
  return allowedOrigins.includes(origin);
}

module.exports = {
  calculateDistance,
  calculateFare,
  generateIdempotencyKey,
  isValidCoordinates,
  parsePoint,
  formatLocationForDB,
  calculateETA,
  retryWithBackoff,
  sanitizeInput,
  isSameOrigin
};