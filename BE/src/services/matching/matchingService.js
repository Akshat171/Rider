const driverRepository = require('../../repositories/driverRepository');
const redisClient = require('../../config/redis');
const { BusinessRules, CacheKeys, DriverStatus } = require('../../config/constants');
const { calculateETA } = require('../../utils/helpers');

class MatchingService {
  /**
   * Find best available driver for a ride
   * @param {Object} rideDetails - Ride information
   * @returns {Object|null} Matched driver or null
   */
  async findDriver(rideDetails) {
    const { pickup_location, vehicle_tier, ride_id } = rideDetails;

    console.log('🔍 Starting driver search:', {
      pickup_location,
      vehicle_tier,
      search_radius_km: BusinessRules.DRIVER_SEARCH_RADIUS_KM
    });

    // Step 1: Get drivers from Redis geospatial index (fast lookup)
    const nearbyDriverIds = await this.getNearbyDriversFromCache(
      pickup_location,
      BusinessRules.DRIVER_SEARCH_RADIUS_KM
    );

    console.log(`📍 Found ${nearbyDriverIds.length} drivers in Redis within ${BusinessRules.DRIVER_SEARCH_RADIUS_KM}km`);

    if (nearbyDriverIds.length === 0) {
      // Fallback to database if cache miss
      console.log('⚠️  No drivers in cache, falling back to database query');
      return await this.findDriverFromDatabase(pickup_location, vehicle_tier);
    }

    // Step 2: Filter and rank drivers
    const availableDrivers = await this.filterAvailableDrivers(nearbyDriverIds, vehicle_tier);

    console.log(`✅ ${availableDrivers.length} available drivers after filtering (vehicle_tier: ${vehicle_tier})`);

    if (availableDrivers.length === 0) {
      // Try database as fallback
      console.log('⚠️  No available drivers after filtering, trying database fallback');
      return await this.findDriverFromDatabase(pickup_location, vehicle_tier);
    }

    // Step 3: Select best driver based on ranking
    const selectedDriver = this.rankAndSelectDriver(availableDrivers);

    // Step 4: Calculate ETA
    if (selectedDriver && selectedDriver.distance_km) {
      selectedDriver.eta_minutes = calculateETA(selectedDriver.distance_km);
    }

    console.log('🎯 Selected driver:', {
      driver_id: selectedDriver?.id,
      distance_km: selectedDriver?.distance_km,
      eta_minutes: selectedDriver?.eta_minutes
    });

    return selectedDriver;
  }

  /**
   * Get nearby drivers from Redis geospatial index
   */
  async getNearbyDriversFromCache(location, radiusKm) {
    try {
      // Validate location
      if (!location || !location.longitude || !location.latitude) {
        console.error('Invalid location for geo query:', location);
        return [];
      }

      const driversWithDistance = await redisClient.geoRadiusWithDist(
        CacheKeys.DRIVER_LOCATIONS_GEO,
        parseFloat(location.longitude),
        parseFloat(location.latitude),
        radiusKm,
        'km'
      );

      if (!driversWithDistance || driversWithDistance.length === 0) {
        console.log('No drivers found in Redis geo index');
        return [];
      }

      return driversWithDistance.map(([driverId, distance]) => ({
        driverId,
        distance_km: parseFloat(distance)
      }));
    } catch (error) {
      console.error('Redis geo query error:', error);
      return [];
    }
  }

  /**
   * Fallback to database query for nearby drivers
   */
  async findDriverFromDatabase(location, vehicleTier) {
    try {
      console.log('Searching for drivers in database...', { location, vehicleTier });
      
      const drivers = await driverRepository.findNearbyDrivers(
        location,
        BusinessRules.DRIVER_SEARCH_RADIUS_KM,
        vehicleTier
      );

      console.log(`Found ${drivers.length} drivers in database`);

      return drivers.length > 0 ? drivers[0] : null;
    } catch (error) {
      console.error('Database driver search error:', error);
      return null;
    }
  }

  /**
   * Filter drivers by availability and vehicle tier
   */
  async filterAvailableDrivers(nearbyDrivers, vehicleTier) {
    const availableDrivers = [];

    console.log(`🔎 Filtering ${nearbyDrivers.length} nearby drivers...`);

    // Get socketHandler instance to check WebSocket connections
    const socketHandler = global.socketHandler;

    for (const { driverId, distance_km } of nearbyDrivers) {
      // Check driver status from cache
      const statusKey = CacheKeys.DRIVER_STATUS(driverId);
      const status = await redisClient.get(statusKey);

      console.log(`  Driver ${driverId}: status=${status}, distance=${distance_km}km`);

      if (status !== DriverStatus.ONLINE) {
        console.log(`    ❌ Skipped - not ONLINE (status: ${status})`);
        continue;
      }

      // Get driver details from database
      const driver = await driverRepository.findById(driverId);

      if (!driver) {
        console.log(`    ❌ Skipped - not found in database`);
        continue;
      }

      console.log(`    Driver details: user_id=${driver.user_id}, tier=${driver.vehicle_tier}, verified=${driver.is_verified}`);

      // ✅ CHECK IF DRIVER IS ACTUALLY CONNECTED VIA WEBSOCKET
      const isConnected = socketHandler && socketHandler.isUserConnected(driver.user_id);
      
      if (!isConnected) {
        console.log(`    ❌ Skipped - NOT connected via WebSocket (user_id: ${driver.user_id})`);
        continue;
      }

      if (driver.vehicle_tier === vehicleTier && driver.is_verified) {
        console.log(`    ✅ Available driver found! (Connected via WebSocket)`);
        availableDrivers.push({
          ...driver,
          distance_km
        });
      } else {
        console.log(`    ❌ Skipped - tier mismatch or not verified`);
      }
    }

    return availableDrivers;
  }

  /**
   * Rank drivers by multiple criteria and select the best one
   * Ranking criteria:
   * 1. Distance (closer is better)
   * 2. Rating (higher is better)
   * 3. Acceptance rate (higher is better)
   */
  rankAndSelectDriver(drivers) {
    if (drivers.length === 0) return null;

    // Sort by composite score
    const rankedDrivers = drivers.map(driver => {
      // Normalize scores (0-1 range)
      const distanceScore = 1 / (1 + driver.distance_km); // Closer = higher score
      const ratingScore = driver.rating / 5; // Max rating is 5
      const acceptanceScore = driver.acceptance_rate / 100; // Max is 100%

      // Weighted scoring (distance: 50%, rating: 30%, acceptance: 20%)
      const compositeScore = 
        (distanceScore * 0.5) +
        (ratingScore * 0.3) +
        (acceptanceScore * 0.2);

      return {
        ...driver,
        compositeScore
      };
    }).sort((a, b) => b.compositeScore - a.compositeScore);

    return rankedDrivers[0];
  }

  /**
   * Offer ride to multiple drivers (for faster matching)
   */
  async offerToMultipleDrivers(rideDetails) {
    const { pickup_location, vehicle_tier } = rideDetails;

    const drivers = await driverRepository.findNearbyDrivers(
      pickup_location,
      BusinessRules.DRIVER_SEARCH_RADIUS_KM,
      vehicle_tier
    );

    // Get socketHandler instance to check WebSocket connections
    const socketHandler = global.socketHandler;

    if (!socketHandler) {
      console.error('❌ socketHandler is not available!');
      return [];
    }

    console.log(`📡 Checking WebSocket connections for ${drivers.length} drivers...`);
    const connectedUsers = socketHandler.getConnectedUsers();
    console.log(`📡 Currently connected users:`, connectedUsers);

    // ✅ Filter only drivers that are connected via WebSocket
    const connectedDrivers = drivers.filter(driver => {
      console.log(`  🔍 Checking driver ${driver.id}:`);
      console.log(`     - user_id: ${driver.user_id}`);
      console.log(`     - status: ${driver.status}`);
      
      const isConnected = socketHandler.isUserConnected(driver.user_id);
      console.log(`     - WebSocket connected: ${isConnected ? '✅ YES' : '❌ NO'}`);
      
      if (!isConnected) {
        console.log(`⚠️  Skipping driver ${driver.id} (user: ${driver.user_id}) - NOT connected via WebSocket`);
      } else {
        console.log(`✅ Driver ${driver.id} is connected and available!`);
      }
      
      return isConnected;
    });

    console.log(`✅ Found ${connectedDrivers.length} connected drivers out of ${drivers.length} total`);

    const topDrivers = connectedDrivers.slice(0, BusinessRules.MAX_DRIVER_OFFERS);

    return topDrivers.map(driver => ({
      ...driver,
      eta_minutes: calculateETA(driver.distance_km)
    }));
  }

  /**
   * Update driver location in cache (called from location update endpoint)
   */
  async updateDriverLocationCache(driverId, location, status = DriverStatus.ONLINE) {
    try {
      console.log('📍 [REDIS] Updating driver location cache:', {
        driverId,
        location,
        status
      });

      // Validate location data
      if (!location || typeof location.longitude !== 'number' || typeof location.latitude !== 'number') {
        console.error('❌ Invalid location data for cache update:', location);
        return false;
      }

      // Update geospatial index
      const geoResult = await redisClient.geoAdd(
        CacheKeys.DRIVER_LOCATIONS_GEO,
        parseFloat(location.longitude),
        parseFloat(location.latitude),
        driverId
      );

      console.log(`✅ [REDIS] Driver ${driverId} added to GEO index:`, {
        key: CacheKeys.DRIVER_LOCATIONS_GEO,
        longitude: location.longitude,
        latitude: location.latitude,
        result: geoResult
      });

      // Update driver status
      await redisClient.set(
        CacheKeys.DRIVER_STATUS(driverId),
        status,
        60 // TTL 60 seconds
      );

      console.log(`✅ [REDIS] Driver ${driverId} status set to: ${status}`);

      // Store full location data
      await redisClient.setJSON(
        CacheKeys.DRIVER_LOCATION(driverId),
        {
          ...location,
          timestamp: new Date().toISOString()
        },
        60
      );

      return true;
    } catch (error) {
      console.error('Failed to update driver location cache:', error);
      return false;
    }
  }

  /**
   * Remove driver from available pool
   */
  async removeDriverFromPool(driverId) {
    try {
      await redisClient.geoRemove(CacheKeys.DRIVER_LOCATIONS_GEO, driverId);
      await redisClient.set(CacheKeys.DRIVER_STATUS(driverId), DriverStatus.BUSY, 60);
    } catch (error) {
      console.error('Failed to remove driver from pool:', error);
    }
  }
}

module.exports = new MatchingService();