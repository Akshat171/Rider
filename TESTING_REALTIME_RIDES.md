# Testing Real-Time Ride Matching

## What Was Fixed

### 1. **Driver Location Tracking** ✅
- **Before**: Driver used hardcoded location (28.6139, 77.2090)
- **After**: Driver requests real GPS location from browser
- Uses `navigator.geolocation.watchPosition()` for continuous updates
- Falls back to Delhi coordinates if location access denied

### 2. **Location Updates to Backend** ✅
- Driver sends location to backend every 5 seconds when ONLINE
- Backend stores location in Redis geospatial index
- Backend automatically sets driver status to ONLINE when receiving location

### 3. **Driver Verification** ✅
- Test driver is now marked as `is_verified = true`
- Only verified drivers receive ride requests

### 4. **Better Logging** ✅
- Added detailed console logs to track:
  - Driver location updates
  - Redis geospatial search
  - Driver filtering process
  - Ride offer process

## How to Test Real-Time Ride Matching

### Prerequisites
Make sure these services are running:
```bash
# 1. PostgreSQL (check with)
psql -U rideadmin -d ride_hailing -c "SELECT 1;"

# 2. Redis (check with)
redis-cli ping

# 3. Backend API
cd /Users/akshat/Desktop/Rider/BE
npm start

# 4. Frontend
cd /Users/akshat/Desktop/Rider/frontend
npm start
```

### Step-by-Step Test

#### Window 1: Driver Dashboard

1. **Open** `http://localhost:3001/login`
2. **Login as Driver:**
   - Email: `driver@test.com`
   - Password: `password123`
3. **Allow location access** when browser prompts
4. **Click "Go Online"** button
5. **Watch the console** (F12 → Console tab):
   ```
   🌍 Requesting driver location...
   📍 Initial location obtained: {latitude: X, longitude: Y}
   🟢 Driver going ONLINE
   ✅ Socket connected: abc123
   📍 Location updated: {latitude: X, longitude: Y}
   ```

#### Window 2: Rider Dashboard

1. **Open another browser window/tab** (or use incognito)
2. **Login as Rider:**
   - Email: `rider@test.com`
   - Password: `password123`
3. **Allow location access** when prompted
4. **Enter ride details:**
   - Pickup: Will auto-fill with your current location
   - Destination: Enter any address (or use default)
   - Vehicle Type: Select **ECONOMY** (must match driver's tier)
5. **Click "Request Ride"**
6. **Watch for:**
   - "🔍 Searching for Drivers..." message on rider screen
   - Ride request notification appears on driver screen

#### Window 3: Backend Console

Watch the backend logs for:
```
🔍 Starting driver search: { pickup_location: ..., vehicle_tier: 'ECONOMY' }
📍 Found 1 drivers in Redis within 10km
🔎 Filtering 1 nearby drivers...
  Driver abc-123: status=ONLINE, distance=2.5km
    Driver details: tier=ECONOMY, verified=true
    ✅ Available driver found!
✅ 1 available drivers after filtering
📢 Offering ride abc-xyz to driver def-456
```

#### Driver Accepts Ride

1. **On Driver Dashboard**, click "✅ Accept" button
2. **Watch Rider Dashboard** - should show:
   - "✅ Driver Found!"
   - Driver details (name, rating, vehicle, ETA)
3. **Backend logs** should show:
   ```
   Ride accepted: abc-xyz
   Notifying rider about driver match
   ```

## Common Issues & Solutions

### Issue 1: No drivers found
**Symptoms:** Rider sees "Searching..." forever, no notification on driver screen

**Possible causes:**
1. **Driver not ONLINE** → Check driver clicked "Go Online"
2. **Driver location not in Redis** → Check backend logs for location updates
3. **Vehicle tier mismatch** → Rider requesting PREMIUM but driver is ECONOMY
4. **Driver not verified** → Run `node create-test-user.js` again

**Debug steps:**
```bash
# Check if driver location is in Redis
redis-cli
> GEORADIUS drivers:locations 77.2090 28.6139 10 km WITHDIST

# Check driver status
> GET driver:status:<driver-id>

# Should return "ONLINE"
```

### Issue 2: Location permission denied
**Symptoms:** "📍 Getting your location..." screen stuck

**Solution:**
1. Click the 🔒 lock icon in browser address bar
2. Reset location permissions
3. Refresh page and allow location access
4. Or use default location (Delhi): Will work if both driver and rider use default

### Issue 3: WebSocket not connected
**Symptoms:** "❌ Socket disconnected" in console

**Solution:**
```bash
# Check if backend is running on correct port
curl http://localhost:3000/health

# Check Socket.IO connection
# Should see "✅ Client connected" in backend logs
```

### Issue 4: Redis connection failed
**Symptoms:** Error in backend logs: "Redis connection refused"

**Solution:**
```bash
# Start Redis
redis-server

# Or on macOS with Homebrew:
brew services start redis
```

## Testing Different Scenarios

### Scenario 1: Driver Timeout
1. Driver goes online
2. Rider requests ride
3. Driver DOESN'T accept within 15 seconds
4. **Expected:** Ride offer goes to next available driver (if any)

### Scenario 2: Multiple Drivers
1. Create more test drivers (modify create-test-user.js)
2. Have multiple drivers go online
3. Rider requests ride
4. **Expected:** Offer goes to closest driver first

### Scenario 3: Vehicle Tier Matching
1. Driver is ECONOMY tier
2. Rider requests PREMIUM ride
3. **Expected:** Driver doesn't receive offer (tier mismatch)

### Scenario 4: Driver Out of Range
1. Driver in Delhi (28.6139, 77.2090)
2. Rider in Mumbai (19.0760, 72.8777)
3. **Expected:** "No drivers available" (beyond 10km radius)

## Debug Commands

### Check driver in database:
```sql
SELECT id, user_id, vehicle_tier, status, is_verified,
       ST_AsText(current_location) as location
FROM drivers
JOIN users ON drivers.user_id = users.id
WHERE users.email = 'driver@test.com';
```

### Check Redis keys:
```bash
redis-cli
> KEYS driver:*
> GEORADIUS drivers:locations 77.2090 28.6139 10 km WITHDIST
> GET driver:status:<driver-id>
```

### Monitor WebSocket events:
Open browser console (F12) and watch for:
- `ride:requested` - Driver receives ride offer
- `ride:driver:matched` - Rider notified of driver match
- `driver:location:update` - Real-time driver location

## Success Criteria

✅ Driver can go online and location updates every 5 seconds
✅ Driver location visible in Redis geospatial index
✅ Rider can request ride and sees "Searching..." state
✅ Driver receives real-time notification with Accept/Reject buttons
✅ When driver accepts, rider sees driver details instantly
✅ All updates happen in real-time via WebSocket (no page refresh needed)

## Performance Metrics

- **Driver matching**: < 2 seconds
- **WebSocket notification**: < 500ms
- **Location update frequency**: Every 5 seconds
- **Offer timeout**: 15 seconds per driver

---

**Need Help?** Check the backend console logs - they now include detailed debugging information for every step of the matching process.
