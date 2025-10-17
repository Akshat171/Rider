const tripRepository = require('../repositories/tripRepository');
const rideRepository = require('../repositories/rideRepository');
const driverRepository = require('../repositories/driverRepository');
const receiptService = require('./receiptService');
const { AppError } = require('../middleware/errorHandler');
const { TripStatus, RideStatus, DriverStatus, HttpStatus, ErrorMessages, BusinessRules } = require('../config/constants');
const { calculateFare } = require('../utils/helpers');
const db = require('../config/database');

class TripService {
  /**
   * Start a trip
   */
  async startTrip(rideId, driverId) {
    return await db.transaction(async () => {
      // Get ride details
      const ride = await rideRepository.findById(rideId);
      if (!ride) {
        throw new AppError(ErrorMessages.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      if (ride.driver_id !== driverId) {
        throw new AppError('Driver not assigned to this ride', HttpStatus.FORBIDDEN);
      }

      if (ride.status !== RideStatus.DRIVER_ARRIVED) {
        throw new AppError('Cannot start trip - driver must arrive first', HttpStatus.BAD_REQUEST);
      }

      // Get fare rates
      const fareRates = BusinessRules.FARE_RATES[ride.vehicle_tier];
      if (!fareRates) {
        throw new AppError('Invalid vehicle tier', HttpStatus.BAD_REQUEST);
      }

      // Validate surge multiplier
      const surgeMultiplier = ride.surge_multiplier || 1.0;

      // Create trip
      const trip = await tripRepository.create({
        ride_id: rideId,
        driver_id: driverId,
        rider_id: ride.rider_id,
        start_location: ride.pickup_location,
        base_fare: fareRates.BASE,
        surge_amount: (fareRates.BASE * (surgeMultiplier - 1.0))
      });

      // Update ride status
      await rideRepository.updateStatus(rideId, RideStatus.TRIP_STARTED, {
        currentVersion: ride.version
      });

      return trip;
    });
  }

  /**
   * End a trip and calculate final fare
   */
  async endTrip(tripId, endData) {
    const { end_location, distance_km, duration_minutes } = endData;

    return await db.transaction(async () => {
      // Get trip details
      const trip = await tripRepository.findById(tripId);
      if (!trip) {
        throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      if (trip.status !== TripStatus.ACTIVE) {
        throw new AppError('Trip is not active', HttpStatus.BAD_REQUEST);
      }

      // Get ride to determine vehicle tier
      const ride = await rideRepository.findById(trip.ride_id);
      if (!ride) {
        throw new AppError(ErrorMessages.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      // Validate surge multiplier
      const surgeMultiplier = ride.surge_multiplier || 1.0;

      // Calculate final fare
      const fareDetails = calculateFare(
        ride.vehicle_tier,
        distance_km,
        duration_minutes,
        surgeMultiplier
      );

      // End trip
      const completedTrip = await tripRepository.endTrip(tripId, {
        end_location,
        distance_km,
        duration_minutes,
        distance_fare: fareDetails.distanceFare,
        time_fare: fareDetails.timeFare,
        total_fare: fareDetails.totalFare
      });

      // Update ride status
      await rideRepository.updateStatus(ride.id, RideStatus.COMPLETED, {
        currentVersion: ride.version
      });

      // Update driver stats
      await driverRepository.incrementTotalTrips(trip.driver_id);

      // ✅ Set driver back to ONLINE (available for new rides)
      await driverRepository.updateStatus(trip.driver_id, DriverStatus.ONLINE);
      console.log(`✅ Driver ${trip.driver_id} completed trip, now ONLINE and available`);

      // Update Redis cache to reflect driver is available
      const redisClient = require('../config/redis');
      const { CacheKeys, CacheTTL } = require('../config/constants');
      await redisClient.set(
        CacheKeys.DRIVER_STATUS(trip.driver_id),
        DriverStatus.ONLINE,
        CacheTTL.DRIVER_STATUS
      );

      // Generate receipt
      const receipt = await receiptService.generateReceipt(tripId);

      // Trigger payment notification asynchronously
      this._notifyPaymentRequired(trip.rider_id, tripId, completedTrip.total_fare, receipt);

      return {
        trip: completedTrip,
        fare_breakdown: fareDetails,
        receipt
      };
    });
  }

  /**
   * Notify rider that payment is required (non-blocking)
   * @private
   */
  _notifyPaymentRequired(riderId, tripId, amount, receipt) {
    process.nextTick(() => {
      try {
        console.log(`💳 Trip ${tripId} completed. Ready for payment of ₹${amount}`);

        // Notify rider that payment is required
        if (global.socketHandler && typeof global.socketHandler.notifyPaymentRequired === 'function') {
          global.socketHandler.notifyPaymentRequired(riderId, {
            trip_id: tripId,
            amount: amount,
            receipt
          });
        }
      } catch (error) {
        console.error('Error triggering payment notification:', error);
      }
    });
  }

  /**
   * Get trip by ID
   */
  async getTripById(tripId) {
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return trip;
  }

  /**
   * Get trip by ride ID
   */
  async getTripByRideId(rideId) {
    const trip = await tripRepository.findByRideId(rideId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return trip;
  }

  /**
   * Pause trip (for restroom breaks, etc.)
   */
  async pauseTrip(tripId) {
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (trip.status !== TripStatus.ACTIVE) {
      throw new AppError('Only active trips can be paused', HttpStatus.BAD_REQUEST);
    }

    return await tripRepository.updateStatus(tripId, TripStatus.PAUSED);
  }

  /**
   * Resume paused trip
   */
  async resumeTrip(tripId) {
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (trip.status !== TripStatus.PAUSED) {
      throw new AppError('Only paused trips can be resumed', HttpStatus.BAD_REQUEST);
    }

    return await tripRepository.updateStatus(tripId, TripStatus.ACTIVE);
  }
}

module.exports = new TripService();
