const driverRepository = require('../repositories/driverRepository');
const rideRepository = require('../repositories/rideRepository');
const matchingService = require('../services/matching/matchingService');
const { queueLocationHistory } = require('../services/queue/locationQueue');
const redisClient = require('../config/redis');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { HttpStatus, RideStatus, DriverStatus, ErrorMessages, CacheKeys, CacheTTL } = require('../config/constants');

class DriverController {
  /**
   * POST /v1/drivers/:id/location - Send driver location updates
   */
  updateLocation = asyncHandler(async (req, res) => {
    const { id: driverId } = req.params;
    const { location, speed, heading, accuracy, request_id } = req.body;

    // Check for idempotency
    if (request_id) {
      const idempotencyKey = CacheKeys.IDEMPOTENCY_KEY(request_id);
      const existingResult = await redisClient.get(idempotencyKey);
      
      if (existingResult) {
        // Return cached response for duplicate request
        return res.status(HttpStatus.OK).json(JSON.parse(existingResult));
      }
    }

    // Verify driver exists
    const driver = await driverRepository.findById(driverId);
    if (!driver) {
      throw new AppError(ErrorMessages.DRIVER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Update location in database
    await driverRepository.updateLocation(driverId, location);

    // Queue location history for async persistence (using Bull)
    await queueLocationHistory(driverId, {
      location,
      speed,
      heading,
      accuracy
    });

    // Determine driver status - if sending location, they should be ONLINE
    // (unless they're currently on a ride - BUSY)
    const effectiveStatus = driver.status === DriverStatus.BUSY ? DriverStatus.BUSY : DriverStatus.ONLINE;

    // Update driver status in database if it changed
    if (driver.status !== effectiveStatus) {
      console.log(`🔄 Updating driver ${driverId} status from ${driver.status} to ${effectiveStatus}`);
      await driverRepository.updateStatus(driverId, effectiveStatus);
    }

    // Update Redis cache for fast matching
    await matchingService.updateDriverLocationCache(driverId, location, effectiveStatus);

    console.log(`📍 Driver ${driverId} location updated:`, {
      location,
      status: effectiveStatus,
      driverName: `${driver.first_name} ${driver.last_name}`
    });

    // Broadcast location via WebSocket if available
    if (global.socketHandler) {
      // If driver has active ride, broadcast to that ride
      global.socketHandler.broadcastDriverLocation(null, driverId, location);
    }

    const response = {
      success: true,
      message: 'Location updated successfully',
      data: {
        driver_id: driverId,
        location,
        timestamp: new Date().toISOString()
      }
    };

    // Cache response for idempotency
    if (request_id) {
      const idempotencyKey = CacheKeys.IDEMPOTENCY_KEY(request_id);
      await redisClient.set(idempotencyKey, JSON.stringify(response), CacheTTL.IDEMPOTENCY);
    }

    res.status(HttpStatus.OK).json(response);
  });

  /**
   * POST /v1/drivers/:id/accept - Accept ride assignment
   */
  acceptRide = asyncHandler(async (req, res) => {
    const { id: driverId } = req.params;
    const { ride_id } = req.body;

    // Verify driver exists
    const driver = await driverRepository.findById(driverId);
    if (!driver) {
      throw new AppError(ErrorMessages.DRIVER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Use database transaction with row-level locks
    const db = require('../config/database');
    
    const result = await db.transaction(async (client) => {
      // Lock the ride row for update (prevents concurrent modifications)
      const lockQuery = `
        SELECT * FROM rides 
        WHERE id = $1 
        FOR UPDATE NOWAIT
      `;
      
      let rideRow;
      try {
        const lockResult = await client.query(lockQuery, [ride_id]);
        rideRow = lockResult.rows[0];
      } catch (error) {
        if (error.code === '55P03') { // Lock not available
          throw new AppError('Ride is being processed by another driver', HttpStatus.CONFLICT);
        }
        throw error;
      }

      if (!rideRow) {
        throw new AppError(ErrorMessages.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      // Check if ride is available for acceptance
      if (rideRow.status !== RideStatus.SEARCHING && rideRow.status !== RideStatus.DRIVER_ASSIGNED) {
        throw new AppError('Ride is not available for acceptance', HttpStatus.BAD_REQUEST);
      }

      // If ride already has a driver assigned, check if it's the same driver
      if (rideRow.driver_id && rideRow.driver_id !== driverId) {
        throw new AppError('Ride already assigned to another driver', HttpStatus.CONFLICT);
      }

      // Update ride with driver assignment
      const updateQuery = `
        UPDATE rides 
        SET status = $1, 
            driver_id = $2, 
            driver_assigned_at = CURRENT_TIMESTAMP,
            version = version + 1
        WHERE id = $3
        RETURNING *,
                  ST_X(pickup_location::geometry) as pickup_lng,
                  ST_Y(pickup_location::geometry) as pickup_lat,
                  ST_X(destination_location::geometry) as dest_lng,
                  ST_Y(destination_location::geometry) as dest_lat
      `;
      
      const updateResult = await client.query(updateQuery, [
        RideStatus.DRIVER_ASSIGNED,
        driverId,
        ride_id
      ]);

      // Update driver status to busy
      await client.query(
        'UPDATE drivers SET status = $1 WHERE id = $2',
        [DriverStatus.BUSY, driverId]
      );

      return updateResult.rows[0];
    });

    // Format the ride
    const updatedRide = rideRepository.formatRide(result);

    // Remove driver from available pool in Redis
    await matchingService.removeDriverFromPool(driverId);

    // Notify rider via WebSocket
    if (global.socketHandler) {
      global.socketHandler.notifyDriverMatched(updatedRide.rider_id, ride_id, {
        id: driver.id,
        name: `${driver.first_name} ${driver.last_name}`,
        rating: driver.rating,
        vehicle: `${driver.vehicle_make} ${driver.vehicle_model}`,
        vehicle_plate: driver.vehicle_plate,
        phone: driver.phone,
        current_location: driver.current_location
      });
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Ride accepted successfully',
      data: {
        ride: updatedRide,
        driver: {
          id: driver.id,
          name: `${driver.first_name} ${driver.last_name}`,
          phone: driver.phone,
          vehicle: `${driver.vehicle_make} ${driver.vehicle_model}`,
          vehicle_plate: driver.vehicle_plate,
          rating: driver.rating
        }
      }
    });
  });

  /**
   * POST /v1/drivers/:id/arrived - Mark driver as arrived at pickup
   */
  markArrived = asyncHandler(async (req, res) => {
    const { id: driverId } = req.params;
    const { ride_id } = req.body;

    // Verify driver exists
    const driver = await driverRepository.findById(driverId);
    if (!driver) {
      throw new AppError(ErrorMessages.DRIVER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Get ride details
    const ride = await rideRepository.findById(ride_id);
    if (!ride) {
      throw new AppError(ErrorMessages.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Verify driver is assigned to this ride
    if (ride.driver_id !== driverId) {
      throw new AppError('Driver not assigned to this ride', HttpStatus.FORBIDDEN);
    }

    // Verify ride is in correct status
    if (ride.status !== RideStatus.DRIVER_ASSIGNED) {
      throw new AppError(
        `Cannot mark as arrived. Current status: ${ride.status}`,
        HttpStatus.BAD_REQUEST
      );
    }

    // Update ride status to DRIVER_ARRIVED
    const updatedRide = await rideRepository.updateStatus(
      ride_id,
      RideStatus.DRIVER_ARRIVED,
      { currentVersion: ride.version }
    );

    console.log(`📍 Driver ${driverId} marked as arrived for ride ${ride_id}`);

    // Notify rider via WebSocket
    if (global.socketHandler) {
      global.socketHandler.notifyDriverArrived(ride.rider_id, ride_id);
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Driver arrival confirmed',
      data: {
        ride: updatedRide
      }
    });
  });
}

module.exports = new DriverController();