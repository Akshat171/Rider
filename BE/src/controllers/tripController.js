const tripService = require('../services/tripService');
const driverRepository = require('../repositories/driverRepository');
const matchingService = require('../services/matching/matchingService');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { HttpStatus, DriverStatus, ErrorMessages } = require('../config/constants');

class TripController {
  /**
   * POST /v1/trips/start - Start a trip
   */
  startTrip = asyncHandler(async (req, res) => {
    const { ride_id, driver_id } = req.body;

    // Verify driver
    const driver = await driverRepository.findById(driver_id);
    if (!driver) {
      throw new AppError(ErrorMessages.DRIVER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Start trip
    const trip = await tripService.startTrip(ride_id, driver_id);

    console.log(`🚗 Trip ${trip.id} started for ride ${ride_id}`);

    // Notify via WebSocket
    if (global.socketHandler) {
      global.socketHandler.notifyTripStarted(
        trip.rider_id,
        trip.driver_id,
        trip
      );
    }

    res.status(HttpStatus.CREATED).json({
      success: true,
      message: 'Trip started successfully',
      data: {
        trip
      }
    });
  });

  /**
   * GET /v1/trips/:id - Get trip details
   */
  getTripById = asyncHandler(async (req, res) => {
    const { id: tripId } = req.params;

    const trip = await tripService.getTripById(tripId);

    res.status(HttpStatus.OK).json({
      success: true,
      data: { trip }
    });
  });

  /**
   * GET /v1/rides/:rideId/trip - Get trip by ride ID
   */
  getTripByRideId = asyncHandler(async (req, res) => {
    const { rideId } = req.params;

    const trip = await tripService.getTripByRideId(rideId);

    res.status(HttpStatus.OK).json({
      success: true,
      data: { trip }
    });
  });

  /**
   * POST /v1/trips/:id/pause - Pause a trip
   */
  pauseTrip = asyncHandler(async (req, res) => {
    const { id: tripId } = req.params;

    const trip = await tripService.pauseTrip(tripId);

    console.log(`⏸️  Trip ${tripId} paused`);

    // Notify via WebSocket
    if (global.socketHandler) {
      global.socketHandler.notifyTripPaused(
        trip.rider_id,
        trip.driver_id,
        tripId
      );
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Trip paused successfully',
      data: { trip }
    });
  });

  /**
   * POST /v1/trips/:id/resume - Resume a paused trip
   */
  resumeTrip = asyncHandler(async (req, res) => {
    const { id: tripId } = req.params;

    const trip = await tripService.resumeTrip(tripId);

    console.log(`▶️  Trip ${tripId} resumed`);

    // Notify via WebSocket
    if (global.socketHandler) {
      global.socketHandler.notifyTripResumed(
        trip.rider_id,
        trip.driver_id,
        tripId
      );
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Trip resumed successfully',
      data: { trip }
    });
  });

  /**
   * POST /v1/trips/:id/end - End trip and trigger fare calculation
   */
  endTrip = asyncHandler(async (req, res) => {
    const { id: tripId } = req.params;
    const { end_location, distance_km, duration_minutes } = req.body;

    const result = await tripService.endTrip(tripId, {
      end_location,
      distance_km,
      duration_minutes
    });

    // Get trip details to find driver
    const trip = result.trip;

    // Set driver back to online status
    await driverRepository.updateStatus(trip.driver_id, DriverStatus.ONLINE);

    // Update driver location cache (make them available again)
    const driver = await driverRepository.findById(trip.driver_id);
    if (driver && driver.current_location) {
      await matchingService.updateDriverLocationCache(
        trip.driver_id,
        driver.current_location,
        DriverStatus.ONLINE
      );
    }

    // Notify via WebSocket
    if (global.socketHandler) {
      global.socketHandler.notifyTripEnded(
        trip.rider_id,
        trip.driver_id,
        trip,
        result.fare_breakdown
      );
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Trip ended successfully',
      data: {
        trip: result.trip,
        fare_breakdown: result.fare_breakdown,
        receipt: result.receipt
      }
    });
  });
}

module.exports = new TripController();