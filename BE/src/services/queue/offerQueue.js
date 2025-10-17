const Queue = require('bull');
const rideRepository = require('../../repositories/rideRepository');
const driverRepository = require('../../repositories/driverRepository');
const matchingService = require('../matching/matchingService');
const { RideStatus, DriverStatus, BusinessRules } = require('../../config/constants');

// Create driver offer queue
const driverOfferQueue = new Queue('driver-offers', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD
  },
  defaultJobOptions: {
    attempts: 1, // No retry for offers
    removeOnComplete: true,
    removeOnFail: true
  }
});

// Process driver offer jobs with timeout
driverOfferQueue.process(async (job) => {
  const { rideId, driverIds, currentOfferIndex = 0 } = job.data;
  
  try {
    console.log(`📢 Offering ride ${rideId} to driver ${driverIds[currentOfferIndex]} (${currentOfferIndex + 1}/${driverIds.length})`);
    
    // Get ride details
    const ride = await rideRepository.findById(rideId);
    
    // Check if ride is still available
    if (!ride || ride.status !== RideStatus.SEARCHING) {
      console.log(`⏭️ Ride ${rideId} is no longer available`);
      return { success: false, reason: 'ride_not_available' };
    }
    
    const driverId = driverIds[currentOfferIndex];
    const driver = await driverRepository.findById(driverId);
    
    if (!driver || driver.status !== DriverStatus.ONLINE) {
      console.log(`⏭️ Driver ${driverId} is not available, trying next driver`);
      
      // Try next driver
      if (currentOfferIndex + 1 < driverIds.length) {
        await queueDriverOffer(rideId, driverIds, currentOfferIndex + 1);
      } else {
        console.log(`❌ No more drivers available for ride ${rideId}`);
      }
      return { success: false, reason: 'driver_not_available' };
    }
    
    // Send offer via WebSocket
    console.log(`🔔 [OFFER] Preparing to send ride offer to driver ${driverId} (user_id: ${driver.user_id})`);
    
    if (global.socketHandler) {
      const rideDetails = {
        id: ride.id,
        rider: {
          name: `${ride.rider_first_name} ${ride.rider_last_name}`,
          phone: ride.rider_phone,
          rating: 4.5 // TODO: Get actual rider rating
        },
        pickup_location: ride.pickup_location,
        pickup_address: ride.pickup_address,
        destination_location: ride.destination_location,
        destination_address: ride.destination_address,
        vehicle_tier: ride.vehicle_tier,
        estimated_fare: ride.estimated_fare,
        surge_multiplier: ride.surge_multiplier
      };
      
      console.log(`📤 [OFFER] Sending ride offer via socket to driver ${driverId}:`, {
        rideId: ride.id,
        pickup: ride.pickup_address,
        destination: ride.destination_address,
        fare: ride.estimated_fare,
        userId: driver.user_id  // ← Added for debugging
      });
      
      // ✅ FIX: Use driver.user_id (WebSocket uses user_id, not driver_id)
      global.socketHandler.offerRideToDriver(driver.user_id, driverId, rideDetails);
      
      console.log(`✅ [OFFER] Ride offer sent successfully to driver ${driverId}`);
    } else {
      console.error(`❌ [OFFER] SocketHandler not available! Cannot send offer to driver ${driverId}`);
    }
    
    // Schedule timeout check (15 seconds) - non-blocking
    _scheduleOfferTimeout(rideId, driverId, driverIds, currentOfferIndex);
    
    return { success: true, driverId };
  } catch (error) {
    console.error('Driver offer job failed:', error);
    throw error;
  }
});

// Event handlers
driverOfferQueue.on('completed', (job, result) => {
  if (result.success) {
    console.log(`✅ Offer sent to driver: ${result.driverId}`);
  }
});

driverOfferQueue.on('failed', (job, err) => {
  console.error(`❌ Driver offer job ${job.id} failed:`, err.message);
});

/**
 * Schedule offer timeout handler (non-blocking)
 * @private
 */
function _scheduleOfferTimeout(rideId, driverId, driverIds, currentOfferIndex) {
  setTimeout(() => {
    (async () => {
      try {
        const updatedRide = await rideRepository.findById(rideId);

        // If ride is still searching and no driver accepted, offer to next driver
        if (updatedRide && updatedRide.status === RideStatus.SEARCHING) {
          console.log(`⏰ Offer timeout for driver ${driverId}, trying next driver`);

          if (currentOfferIndex + 1 < driverIds.length) {
            await queueDriverOffer(rideId, driverIds, currentOfferIndex + 1);
          } else {
            console.log(`❌ All drivers timed out for ride ${rideId}`);
            // Could notify rider about no availability here
          }
        }
      } catch (error) {
        console.error('Error in offer timeout handler:', error);
      }
    })();
  }, BusinessRules.DRIVER_OFFER_TIMEOUT_SEC * 1000);
}

// Queue driver offer
async function queueDriverOffer(rideId, driverIds, currentOfferIndex = 0) {
  try {
    await driverOfferQueue.add(
      { rideId, driverIds, currentOfferIndex },
      {
        jobId: `offer-${rideId}-${driverIds[currentOfferIndex]}-${Date.now()}`,
        priority: 1
      }
    );
  } catch (error) {
    console.error('Failed to queue driver offer:', error);
  }
}

// Graceful shutdown
async function closeOfferQueue() {
  await driverOfferQueue.close();
  console.log('Driver offer queue closed');
}

module.exports = {
  driverOfferQueue,
  queueDriverOffer,
  closeOfferQueue
};

