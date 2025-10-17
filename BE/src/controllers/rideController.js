const rideService = require('../services/rideService');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { HttpStatus } = require('../config/constants');

class RideController {
  /**
   * POST /v1/rides - Create a ride request
   * Requires authentication - rider_id extracted from JWT token
   * For demo mode, rider_id can be provided in request body
   */
  createRide = asyncHandler(async (req, res) => {
    // Priority: Get rider_id from authenticated user (JWT token), fallback to request body
    const riderId = req.user?.id || req.user?.userId || req.body.rider_id;
    
    if (!riderId) {
      throw new AppError(
        'Rider ID required. Please authenticate or provide rider_id in request body.',
        HttpStatus.BAD_REQUEST
      );
    }

    // Merge request body with rider_id (from token or body)
    const rideData = {
      ...req.body,
      rider_id: riderId, // Use authenticated user ID if available, otherwise from body
    };

    const ride = await rideService.createRide(rideData);

    res.status(HttpStatus.CREATED).json({
      success: true,
      data: ride,
      message: 'Ride created successfully. Searching for drivers...'
    });
  });

  /**
   * GET /v1/rides/:id - Get ride status
   */
  getRideById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const ride = await rideService.getRideById(id);

    res.status(HttpStatus.OK).json({
      success: true,
      data: ride
    });
  });
}

module.exports = new RideController();