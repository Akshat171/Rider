const rideRepository = require('../repositories/rideRepository');
const driverRepository = require('../repositories/driverRepository');
const matchingService = require('./matching/matchingService');
const { queueDriverOffer } = require('./queue/offerQueue');
const redisClient = require('../config/redis');
const { AppError } = require('../middleware/errorHandler');
const { RideStatus, DriverStatus, HttpStatus, CacheKeys, CacheTTL, ErrorMessages, BusinessRules } = require('../config/constants');
const { calculateDistance, calculateFare, generateIdempotencyKey } = require('../utils/helpers');

class RideService {
  /**
   * Create a new ride request
   */
  async createRide(rideData) {
    const {
      rider_id,
      pickup_location,
      pickup_address,
      destination_location,
      destination_address,
      vehicle_tier,
      payment_method,
      idempotency_key
    } = rideData;

    // Check for idempotency
    if (idempotency_key) {
      const existingRide = await rideRepository.findByIdempotencyKey(idempotency_key);
      if (existingRide) {
        return existingRide;
      }
    }

    // Calculate estimated fare
    const distance = calculateDistance(
      pickup_location.latitude,
      pickup_location.longitude,
      destination_location.latitude,
      destination_location.longitude
    );

    const estimatedDuration = Math.ceil((distance / 30) * 60); // Assuming 30 km/h average speed
    const fareDetails = calculateFare(vehicle_tier, distance, estimatedDuration, 1.0);

    // Create ride
    const ride = await rideRepository.create({
      rider_id,
      pickup_location,
      pickup_address,
      destination_location,
      destination_address,
      vehicle_tier,
      estimated_fare: fareDetails.totalFare,
      surge_multiplier: 1.0,
      idempotency_key: idempotency_key || generateIdempotencyKey()
    });

    // Cache ride details
    await this.cacheRideDetails(ride);

    // Trigger async driver matching (don't wait)
    this.initiateDriverMatching(ride).catch(err => {
      console.error('Driver matching failed:', err);
    });

    return {
      ...ride,
      estimated_distance_km: parseFloat(distance.toFixed(2)),
      estimated_duration_minutes: estimatedDuration,
      fare_breakdown: fareDetails
    };
  }

  /**
   * Get ride details by ID
   */
  async getRideById(rideId) {
    // Try cache first
    const cached = await redisClient.getJSON(CacheKeys.RIDE_DETAILS(rideId));
    if (cached) {
      return cached;
    }

    // Fetch from database
    const ride = await rideRepository.findById(rideId);
    if (!ride) {
      throw new AppError(ErrorMessages.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Cache it
    await this.cacheRideDetails(ride);

    return ride;
  }

  /**
   * Initiate driver matching (async) - Multi-driver offer system
   */
  async initiateDriverMatching(ride) {
    try {
      // Find top available drivers (up to MAX_DRIVER_OFFERS)
      const drivers = await matchingService.offerToMultipleDrivers({
        pickup_location: ride.pickup_location,
        vehicle_tier: ride.vehicle_tier,
        ride_id: ride.id
      });

      if (!drivers || drivers.length === 0) {
        console.log(`❌ No drivers available for ride ${ride.id}`);
        
        // Update ride status to indicate no drivers available
        await rideRepository.updateStatus(ride.id, RideStatus.NO_DRIVERS_AVAILABLE);
        
        // Notify rider via WebSocket
        if (global.socketHandler) {
          global.socketHandler.io.to(`user:${ride.rider_id}`).emit('ride:no_drivers', {
            ride_id: ride.id,
            message: 'No drivers available right now. Please try again in a few minutes.',
            timestamp: new Date().toISOString()
          });
        }
        
        return {
          ride,
          potential_drivers: 0,
          message: 'No drivers available at the moment'
        };
      }

      console.log(`Found ${drivers.length} drivers for ride ${ride.id}`);

      // Get driver IDs
      const driverIds = drivers.map(d => d.id);

      // Queue offers to drivers sequentially with timeout
      await queueDriverOffer(ride.id, driverIds, 0);

      return {
        ride,
        potential_drivers: drivers.length,
        message: 'Offers sent to drivers'
      };
    } catch (error) {
      console.error('Driver matching error:', error);
      throw error;
    }
  }

  /**
   * Update ride status
   */
  async updateRideStatus(rideId, status, additionalData = {}) {
    const ride = await this.getRideById(rideId);
    
    const updatedRide = await rideRepository.updateStatus(rideId, status, {
      ...additionalData,
      currentVersion: ride.version
    });

    // Invalidate cache
    await redisClient.del(CacheKeys.RIDE_DETAILS(rideId));

    return updatedRide;
  }

  /**
   * Cancel ride
   */
  async cancelRide(rideId, reason, cancelledBy = null) {
    // Get ride details before cancellation
    const ride = await this.getRideById(rideId);
    
    // Update ride status to CANCELLED
    const cancelledRide = await this.updateRideStatus(rideId, RideStatus.CANCELLED, {
      cancellation_reason: reason,
      cancelled_by: cancelledBy,
      cancelled_at: new Date()
    });

    // ✅ If driver was assigned, set them back to ONLINE
    if (ride.driver_id) {
      await driverRepository.updateStatus(ride.driver_id, DriverStatus.ONLINE);
      console.log(`✅ Driver ${ride.driver_id} freed from cancelled ride, now ONLINE`);

      // Update Redis cache
      await redisClient.set(
        CacheKeys.DRIVER_STATUS(ride.driver_id),
        DriverStatus.ONLINE,
        CacheTTL.DRIVER_STATUS
      );

      // Notify driver about cancellation
      if (global.socketHandler) {
        global.socketHandler.notifyRideCancelled(
          ride.rider_id,
          ride.driver_id,
          rideId,
          reason
        );
      }
    }

    return cancelledRide;
  }

  /**
   * Cache ride details
   */
  async cacheRideDetails(ride) {
    try {
      await redisClient.setJSON(
        CacheKeys.RIDE_DETAILS(ride.id),
        ride,
        CacheTTL.RIDE_DETAILS
      );
    } catch (error) {
      console.error('Failed to cache ride details:', error);
    }
  }
}

module.exports = new RideService();