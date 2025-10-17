# ⚠️ No Drivers Available - Complete Handling

## What Happens When No Drivers Are in the Database?

### Scenario

When a rider requests a ride but:
- No drivers exist in the database, OR
- All drivers are offline, OR
- No drivers are connected via WebSocket, OR
- No drivers match the vehicle tier

---

## System Flow

### 1. Rider Requests Ride

```
Rider clicks "Request Ride"
  ↓
POST /v1/rides
  ↓
Ride created with status: SEARCHING
  ↓
Matching service starts looking for drivers
```

### 2. No Drivers Found

```
Matching Service:
  ↓
Query database for nearby drivers
  ↓
Result: 0 drivers found
  ↓
OR drivers found but none connected via WebSocket
  ↓
Result: 0 connected drivers
```

### 3. Backend Response

```javascript
// BE/src/services/rideService.js

if (!drivers || drivers.length === 0) {
  // 1. Update ride status
  await rideRepository.updateStatus(
    ride.id, 
    RideStatus.NO_DRIVERS_AVAILABLE
  );
  
  // 2. Notify rider via WebSocket
  socketHandler.io
    .to(`user:${ride.rider_id}`)
    .emit('ride:no_drivers', {
      ride_id: ride.id,
      message: 'No drivers available right now. Please try again in a few minutes.',
      timestamp: new Date().toISOString()
    });
  
  // 3. Return response
  return {
    ride,
    potential_drivers: 0,
    message: 'No drivers available at the moment'
  };
}
```

### 4. Frontend Notification

```javascript
// Rider Dashboard receives WebSocket event
socketService.onNoDriversAvailable((data) => {
  // Clear the ride request
  setActiveRide(null);
  
  // Show error message
  setError(data.message);
  
  // Show alert
  alert('⚠️ No Drivers Available\n\nNo drivers are online in your area.');
});
```

---

## User Experience

### What Rider Sees:

**Step 1:** Clicks "Request Ride"
- Loading spinner appears
- "Requesting..." button

**Step 2:** Matching fails (no drivers)
- Alert popup appears:
  ```
  ⚠️ No Drivers Available
  
  No drivers are available right now.
  Please try again in a few minutes.
  ```

**Step 3:** Ride request cleared
- Returns to ride request form
- Error message displayed below map
- Can try again immediately

---

## Database State

### Ride Record

```sql
SELECT * FROM rides WHERE id = '<ride-id>';

-- Result:
id: <uuid>
status: 'NO_DRIVERS_AVAILABLE'  ✅
rider_id: <user-id>
driver_id: NULL
created_at: 2025-10-17 10:30:00
updated_at: 2025-10-17 10:30:05  ← Updated when no drivers found
```

---

## Backend Logs

```bash
# When rider requests ride:
POST /v1/rides {...}
✅ PostgreSQL connected
🔍 Starting driver search

# Matching service:
📍 Found 0 drivers in Redis within 10km
⚠️  No drivers in cache, falling back to database query

# Database query:
🔎 Filtering 0 nearby drivers...
✅ 0 available drivers after filtering

# Or if drivers exist but not connected:
📡 Checking WebSocket connections for 4 drivers...
📡 Currently connected users: ['rider-user-id']
  🔍 Checking driver abc123:
     - user_id: xyz789
     - status: ONLINE
     - WebSocket connected: ❌ NO
⚠️  Skipping driver abc123 (user: xyz789) - NOT connected via WebSocket
✅ Found 0 connected drivers out of 4 total

# Final result:
❌ No drivers available for ride <ride-id>
🔔 Notifying rider via WebSocket: ride:no_drivers
```

---

## Solutions for Users

### For Riders:

1. **Wait a few minutes** - Drivers may come online
2. **Try different vehicle tier** - Switch between ECONOMY/PREMIUM/LUXURY
3. **Check different location** - Some areas may have more drivers
4. **Try again later** - Peak hours have more drivers

### For Admins:

1. **Create test drivers:**
   ```bash
   cd /Users/akshat/Desktop/Rider/BE
   node create-test-user.js
   ```

2. **Verify drivers in database:**
   ```sql
   SELECT COUNT(*) FROM drivers;
   SELECT COUNT(*) FROM drivers WHERE status = 'ONLINE';
   ```

3. **Check WebSocket connections:**
   ```bash
   # In backend logs, look for:
   ✅ [SOCKET] User <id> (driver) registered with socket <socket-id>
   📊 [SOCKET] Total connected users: X
   ```

4. **Make sure drivers go online:**
   - Login as driver
   - Click "Go Online"
   - Backend should show: `🟢 Driver going ONLINE`

---

## Testing Scenarios

### Test 1: No Drivers in Database

```bash
# Delete all drivers
cd BE
node clear-drivers.js

# Request ride as rider
# Expected: "No drivers available" alert ✅
```

### Test 2: Drivers Offline

```sql
-- Set all drivers to offline
UPDATE drivers SET status = 'OFFLINE';

-- Request ride
-- Expected: "No drivers available" alert ✅
```

### Test 3: Drivers Not Connected

```bash
# Scenario: Driver accounts exist but not logged in
# Request ride
# Expected: "No drivers available" alert ✅
```

### Test 4: Drivers Online and Connected

```bash
# 1. Login as driver
# 2. Click "Go Online"
# 3. Check console: ✅ Registration confirmed
# 4. Request ride as rider
# Expected: Ride offer sent to driver ✅
```

---

## API Response

### When No Drivers Found

**Request:**
```http
POST /v1/rides
Content-Type: application/json

{
  "pickup_location": {...},
  "destination_location": {...},
  "vehicle_tier": "ECONOMY"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "ride-uuid",
    "rider_id": "user-uuid",
    "status": "NO_DRIVERS_AVAILABLE",
    "pickup_location": {...},
    "destination_location": {...},
    "estimated_fare": 250.50,
    "potential_drivers": 0,
    "message": "No drivers available at the moment",
    "created_at": "2025-10-17T10:30:00Z",
    "updated_at": "2025-10-17T10:30:05Z"
  }
}
```

---

## WebSocket Event

### Event: `ride:no_drivers`

**Emitted to:** `user:<rider-user-id>`

**Payload:**
```json
{
  "ride_id": "ride-uuid",
  "message": "No drivers available right now. Please try again in a few minutes.",
  "timestamp": "2025-10-17T10:30:05.123Z"
}
```

---

## Code Changes Summary

| File | What Changed |
|------|-------------|
| `BE/src/config/constants.js` | Added `NO_DRIVERS_AVAILABLE` status |
| `BE/src/services/rideService.js` | Handle no drivers case with WebSocket notification |
| `frontend/src/services/socket.ts` | Added `onNoDriversAvailable()` listener |
| `frontend/src/pages/RiderDashboard.tsx` | Show alert when no drivers available |

---

## Future Enhancements

### 1. Retry Mechanism

```javascript
// Auto-retry after X seconds
if (no drivers) {
  setTimeout(() => {
    retryRideRequest(rideId);
  }, 30000); // Retry after 30 seconds
}
```

### 2. Notification to Offline Drivers

```javascript
// Send push notification to nearby offline drivers
await sendPushNotification(nearbyDrivers, {
  title: 'Ride Request',
  body: 'A rider is waiting nearby. Go online to accept!'
});
```

### 3. Dynamic Pricing

```javascript
// Offer higher fare to attract drivers
if (no drivers for 5 minutes) {
  increaseSurgeMultiplier();
}
```

### 4. Driver Scheduling

```javascript
// Allow riders to schedule rides for later
createRide({
  scheduled_for: '2025-10-17T14:00:00Z',
  notify_drivers_at: '2025-10-17T13:50:00Z'
});
```

---

## Troubleshooting

### Issue: Always shows "No drivers available"

**Check:**
1. Drivers exist in database?
   ```sql
   SELECT COUNT(*) FROM drivers;
   ```

2. Drivers are ONLINE?
   ```sql
   SELECT status FROM drivers;
   ```

3. Drivers connected via WebSocket?
   ```bash
   # Check backend logs for:
   ✅ [SOCKET] User <id> (driver) registered
   ```

4. Matching service working?
   ```bash
   # Check logs for:
   🔍 Starting driver search
   📍 Found X drivers
   ```

---

**Status:** ✅ Complete "no drivers available" handling implemented!

Riders will now get a clear message when no drivers are available, instead of just waiting indefinitely.

