const geocodingService = require('../services/geocoding/geocodingService');
const { asyncHandler } = require('../middleware/errorHandler');
const { HttpStatus } = require('../config/constants');

class GeocodingController {
  /**
   * GET /v1/geocoding/search?query=...&lat=...&lng=...
   * Search for places (autocomplete)
   */
  searchPlaces = asyncHandler(async (req, res) => {
    const { query, lat, lng } = req.query;

    if (!query) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Query parameter is required'
      });
    }

    const location = lat && lng ? {
      latitude: parseFloat(lat),
      longitude: parseFloat(lng)
    } : null;

    const places = await geocodingService.searchPlaces(query, location);

    res.status(HttpStatus.OK).json({
      success: true,
      data: places
    });
  });

  /**
   * GET /v1/geocoding/reverse?lat=...&lng=...
   * Reverse geocode (get address from coordinates)
   */
  reverseGeocode = asyncHandler(async (req, res) => {
    const { lat, lng } = req.query;

    if (!lat || !lng) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'lat and lng query parameters are required'
      });
    }

    const result = await geocodingService.reverseGeocode(
      parseFloat(lat),
      parseFloat(lng)
    );

    res.status(HttpStatus.OK).json({
      success: true,
      data: result
    });
  });

  /**
   * POST /v1/geocoding/route
   * Get route between two points
   */
  getRoute = asyncHandler(async (req, res) => {
    const { origin, destination } = req.body;

    if (!origin || !destination) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'origin and destination are required'
      });
    }

    const route = await geocodingService.getRoute(origin, destination);

    res.status(HttpStatus.OK).json({
      success: true,
      data: route
    });
  });
}

module.exports = new GeocodingController();
