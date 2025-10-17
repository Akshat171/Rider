# 🚦 Driver Status Management - Complete Implementation Guide

## Driver Status Lifecycle

### Status Types

```javascript
const DriverStatus = {
  OFFLINE: 'OFFLINE',  // Not available for rides
  ONLINE: 'ONLINE',    // Available and waiting for rides
  BUSY: 'BUSY'         // Currently on a ride
};
```

## Complete Status Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    DRIVER STATUS FLOW                        │
└─────────────────────────────────────────────────────────────┘

OFFLINE
   │
   │ ① Driver clicks "Go Online"
   │    → Starts sending location updates
   │
   ▼
ONLINE (Available for rides)
   │
   │ ② Driver accepts a ride
   │    → POST /drivers/:id/accept
   │
   ▼
BUSY (On active ride)
   │
   │ ③ Trip completes OR ride cancelled
   │    → POST /trips/:id/end (trip completion)
   │    → POST /rides/:id/cancel (cancellation)
   │
   ▼
ONLINE (Available again)
   │
   │ ④ Driver stops location updates OR clicks "Go Offline"
   │    → No location updates for 60+ seconds
   │
   ▼
OFFLINE
```

## Current Implementation (What's Working)

### ✅ 1. OFFLINE → ONLINE

**When:** Driver starts sending location updates

**File:** `BE/src/controllers/driverController.js`

```javascript
// Location update automatically sets status to ONLINE
const effectiveStatus = driver.status === DriverStatus.BUSY 
  ? DriverStatus.BUSY 
  : DriverStatus.ONLINE;

if (driver.status !== effectiveStatus) {
  await driverRepository.updateStatus(driverId, effectiveStatus);
}
```

### ✅ 2. ONLINE → BUSY

**When:** Driver accepts a ride

**File:** `BE/src/controllers/driverController.js` - `acceptRide` method

```javascript
// Set driver status to BUSY
await client.query(
  'UPDATE drivers SET status = $1 WHERE id = $2',
  [DriverStatus.BUSY, driverId]
);
```

## Missing Implementation (What Needs to be Fixed)

### ❌ 3. BUSY → ONLINE (MISSING!)

This is the problem! Drivers never automatically return to ONLINE after:
- Trip completion
- Ride cancellation

## The Solution

### Implementation Strategy

Driver should return to ONLINE in these scenarios:

1. **Trip Ends Successfully** → Set ONLINE
2. **Ride Cancelled (before trip starts)** → Set ONLINE
3. **Trip Cancelled (after trip starts)** → Set ONLINE
4. **Payment Completed** → Keep ONLINE (already set)

### Where to Implement

#### Option A: In Trip/Ride Services (Recommended)

**Pros:**
- Centralized business logic
- Automatic status management
- Single source of truth

**Cons:**
- Couples driver status to ride/trip lifecycle

#### Option B: In Driver Controller

**Pros:**
- Driver-specific logic stays in driver module
- More modular

**Cons:**
- Requires calling from multiple places
- Easy to forget in new endpoints

**Recommendation:** Use **Option A** - handle it automatically in services.

## Implementation Code

### 1. Update Trip Service - End Trip

**File:** `BE/src/services/tripService.js`

Add this after the trip ends successfully:

```javascript
async endTrip(tripId, endData) {
  const { end_location, distance_km, duration_minutes } = endData;

  return await db.transaction(async () => {
    // ... existing trip end logic ...
    
    // Update ride status
    await rideRepository.updateStatus(ride.id, RideStatus.COMPLETED, {
      currentVersion: ride.version
    });

    // Update driver stats
    await driverRepository.incrementTotalTrips(trip.driver_id);

    // ✅ NEW: Set driver back to ONLINE (available for new rides)
    await driverRepository.updateStatus(trip.driver_id, DriverStatus.ONLINE);
    console.log(`✅ Driver ${trip.driver_id} is now ONLINE and available for rides`);

    // Also update Redis cache
    const redisClient = require('../config/redis');
    const { CacheKeys } = require('../config/constants');
    await redisClient.set(
      CacheKeys.DRIVER_STATUS(trip.driver_id),
      DriverStatus.ONLINE,
      60
    );

    // Generate receipt
    const receipt = await receiptService.generateReceipt(tripId);

    // ... rest of the logic ...
  });
}
```

### 2. Update Ride Service - Cancel Ride

**File:** `BE/src/services/rideService.js`

Enhance the cancel method:

```javascript
async cancelRide(rideId, reason, cancelledBy = null) {
  // Get ride details before cancellation
  const ride = await this.getRideById(rideId);
  
  // Update ride status to CANCELLED
  const cancelledRide = await this.updateRideStatus(rideId, RideStatus.CANCELLED, {
    cancellation_reason: reason,
    cancelled_by: cancelledBy,
    cancelled_at: new Date()
  });

  // ✅ NEW: If driver was assigned, set them back to ONLINE
  if (ride.driver_id) {
    await driverRepository.updateStatus(ride.driver_id, DriverStatus.ONLINE);
    console.log(`✅ Driver ${ride.driver_id} freed from cancelled ride, now ONLINE`);

    // Update Redis cache
    await redisClient.set(
      CacheKeys.DRIVER_STATUS(ride.driver_id),
      DriverStatus.ONLINE,
      60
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
```

### 3. Update Trip Service - Cancel Trip

**File:** `BE/src/services/tripService.js`

Add a new method for trip cancellation:

```javascript
/**
 * Cancel an active trip
 */
async cancelTrip(tripId, reason) {
  return await db.transaction(async () => {
    // Get trip details
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (trip.status === TripStatus.COMPLETED) {
      throw new AppError('Cannot cancel a completed trip', HttpStatus.BAD_REQUEST);
    }

    // Cancel trip
    const cancelledTrip = await tripRepository.updateStatus(
      tripId,
      TripStatus.CANCELLED,
      { cancellation_reason: reason }
    );

    // Get associated ride
    const ride = await rideRepository.findById(trip.ride_id);
    
    // Cancel ride
    await rideRepository.updateStatus(ride.id, RideStatus.CANCELLED, {
      currentVersion: ride.version,
      cancellation_reason: reason
    });

    // ✅ NEW: Set driver back to ONLINE
    await driverRepository.updateStatus(trip.driver_id, DriverStatus.ONLINE);
    console.log(`✅ Driver ${trip.driver_id} freed from cancelled trip, now ONLINE`);

    // Update Redis
    await redisClient.set(
      CacheKeys.DRIVER_STATUS(trip.driver_id),
      DriverStatus.ONLINE,
      60
    );

    // Notify both parties
    if (global.socketHandler) {
      global.socketHandler.notifyRideCancelled(
        trip.rider_id,
        trip.driver_id,
        ride.id,
        reason
      );
    }

    return cancelledTrip;
  });
}
```

### 4. Optional: Add Manual Status Control

**File:** `BE/src/controllers/driverController.js`

Add endpoint for driver to manually go offline:

```javascript
/**
 * POST /v1/drivers/:id/offline - Driver goes offline
 */
goOffline = asyncHandler(async (req, res) => {
  const { id: driverId } = req.params;

  // Verify driver exists
  const driver = await driverRepository.findById(driverId);
  if (!driver) {
    throw new AppError(ErrorMessages.DRIVER_NOT_FOUND, HttpStatus.NOT_FOUND);
  }

  // Check if driver has active ride
  // Don't allow going offline if BUSY
  if (driver.status === DriverStatus.BUSY) {
    throw new AppError(
      'Cannot go offline while on an active ride',
      HttpStatus.BAD_REQUEST
    );
  }

  // Update status to OFFLINE
  await driverRepository.updateStatus(driverId, DriverStatus.OFFLINE);

  // Clear from Redis
  const redisClient = require('../config/redis');
  const { CacheKeys } = require('../config/constants');
  
  await redisClient.del(CacheKeys.DRIVER_STATUS(driverId));
  await redisClient.del(CacheKeys.DRIVER_LOCATION(driverId));
  
  // Remove from GEO index
  const matchingService = require('../services/matching/matchingService');
  await matchingService.removeDriverFromPool(driverId);

  console.log(`🔴 Driver ${driverId} is now OFFLINE`);

  res.status(HttpStatus.OK).json({
    success: true,
    message: 'Driver is now offline',
    data: {
      driver_id: driverId,
      status: DriverStatus.OFFLINE
    }
  });
});
```

## Status Transition Rules

### Valid Transitions

```
OFFLINE → ONLINE     ✅ (location updates)
ONLINE → BUSY        ✅ (accept ride)
BUSY → ONLINE        ✅ (trip ends, ride cancelled)
ONLINE → OFFLINE     ✅ (manual or timeout)
BUSY → OFFLINE       ❌ (must complete/cancel ride first)
OFFLINE → BUSY       ❌ (must be online first)
```

### Validation Logic

```javascript
function validateStatusTransition(currentStatus, newStatus) {
  const validTransitions = {
    [DriverStatus.OFFLINE]: [DriverStatus.ONLINE],
    [DriverStatus.ONLINE]: [DriverStatus.BUSY, DriverStatus.OFFLINE],
    [DriverStatus.BUSY]: [DriverStatus.ONLINE]
  };

  if (!validTransitions[currentStatus]?.includes(newStatus)) {
    throw new AppError(
      `Invalid status transition: ${currentStatus} → ${newStatus}`,
      HttpStatus.BAD_REQUEST
    );
  }
}
```

## Redis Cache Synchronization

Always update **both** database AND Redis:

```javascript
async function setDriverStatus(driverId, status) {
  // Update database
  await driverRepository.updateStatus(driverId, status);
  
  // Update Redis cache
  await redisClient.set(
    CacheKeys.DRIVER_STATUS(driverId),
    status,
    60 // TTL 60 seconds
  );
  
  console.log(`✅ Driver ${driverId} status: ${status}`);
}
```

## Automatic Timeout (ONLINE → OFFLINE)

Drivers automatically go offline if they stop sending location updates.

**Current Implementation:**

```javascript
// Redis TTL on driver status: 60 seconds
await redisClient.set(
  CacheKeys.DRIVER_STATUS(driverId),
  status,
  60  // ← Expires after 60 seconds
);
```

**Enhancement Needed:**

Add a periodic job to sync database with Redis:

```javascript
// BE/src/jobs/driverStatusSync.js
const cron = require('node-cron');

// Run every 2 minutes
cron.schedule('*/2 * * * *', async () => {
  console.log('🔄 Syncing driver statuses...');
  
  // Get all drivers marked as ONLINE in database
  const onlineDrivers = await driverRepository.findByStatus(DriverStatus.ONLINE);
  
  for (const driver of onlineDrivers) {
    // Check if still in Redis
    const redisStatus = await redisClient.get(
      CacheKeys.DRIVER_STATUS(driver.id)
    );
    
    // If not in Redis (expired), set to OFFLINE in database
    if (!redisStatus) {
      await driverRepository.updateStatus(driver.id, DriverStatus.OFFLINE);
      console.log(`⏰ Driver ${driver.id} timed out → OFFLINE`);
    }
  }
});
```

## Complete Status Management Summary

### When Driver Goes ONLINE:
1. Location update received
2. Database updated: `status = ONLINE`
3. Redis updated: `driver:status:{id} = ONLINE` (TTL 60s)
4. Added to GEO index for matching

### When Driver Accepts Ride:
1. Ride accepted
2. Database updated: `status = BUSY`
3. Redis updated: `driver:status:{id} = BUSY`
4. Removed from matching pool

### When Trip Ends (NEW):
1. Trip completed
2. Fare calculated
3. Receipt generated
4. **Database updated: `status = ONLINE`** ✅
5. **Redis updated: `driver:status:{id} = ONLINE`** ✅
6. **Added back to matching pool** ✅
7. Driver available for new rides

### When Ride Cancelled (NEW):
1. Ride cancelled
2. Driver notified
3. **Database updated: `status = ONLINE`** ✅
4. **Redis updated: `driver:status:{id} = ONLINE`** ✅
5. **Added back to matching pool** ✅
6. Driver available for new rides

### When Driver Goes OFFLINE:
1. Stop sending location updates (60s timeout)
2. OR manual "Go Offline" button
3. Database updated: `status = OFFLINE`
4. Redis keys deleted
5. Removed from GEO index

## Testing the Implementation

### Test 1: Complete Ride Flow

```bash
# 1. Driver goes online
# Expected: status = ONLINE

# 2. Driver accepts ride
# Expected: status = BUSY

# 3. Driver completes trip
# Expected: status = ONLINE (automatically)

# Verify in database:
docker exec -i ride-hailing-postgres psql -U rideadmin -d ride_hailing -c \
  "SELECT id, first_name, status FROM drivers WHERE id = '{driver-id}';"

# Should show: status = ONLINE
```

### Test 2: Cancelled Ride

```bash
# 1. Driver online and accepts ride
# Expected: status = BUSY

# 2. Rider cancels ride
# Expected: status = ONLINE (automatically)
```

### Test 3: Timeout to Offline

```bash
# 1. Driver goes online
# Expected: status = ONLINE

# 2. Stop sending location updates

# 3. Wait 2+ minutes

# Expected: status = OFFLINE (from sync job)
```

## Files to Modify

1. ✅ **`BE/src/services/tripService.js`**
   - Update `endTrip()` method
   - Add driver status reset to ONLINE

2. ✅ **`BE/src/services/rideService.js`**
   - Update `cancelRide()` method
   - Add driver status reset to ONLINE

3. ✅ **`BE/src/services/tripService.js`**
   - Add `cancelTrip()` method
   - Handle trip cancellation properly

4. 🆕 **`BE/src/controllers/driverController.js`**
   - Add `goOffline()` method (optional)
   - Manual offline control

5. 🆕 **`BE/src/jobs/driverStatusSync.js`**
   - Periodic sync job (optional)
   - Auto-timeout inactive drivers

6. 🆕 **`BE/src/routes/index.js`**
   - Add route for `/drivers/:id/offline` (optional)

## Summary

### Current Problem:
❌ Drivers get stuck in BUSY status after completing rides

### Solution:
✅ Automatically set driver to ONLINE when:
- Trip ends successfully
- Ride is cancelled
- Trip is cancelled

### Benefits:
- ✅ Drivers automatically available for new rides
- ✅ No manual intervention needed
- ✅ Proper status lifecycle management
- ✅ Database and Redis stay in sync

---

**Next Steps:** Implement the code changes shown above!

