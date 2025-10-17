# 🚀 Quick Start Guide - Ride Hailing System

## ✅ System is Ready!

Your ride-hailing backend is now fully operational with:

- ✅ **Authentication System** - Login/Register for Riders & Drivers
- ✅ **Live Location Tracking** - Real-time GPS updates (1-2 times/second)
- ✅ **Map Integration** - Mapbox/Google Maps for routes & geocoding
- ✅ **WebSocket Support** - Real-time notifications to drivers
- ✅ **Route Display** - Polylines between rider and driver

---

## 🎯 What You Can Do Now

### 1. **Get a Mapbox Token (Free)**

1. Sign up: https://account.mapbox.com/
2. Create token: https://account.mapbox.com/access-tokens/
3. Copy your token (starts with `pk.`)
4. Update `.env`:
   ```
   MAPBOX_ACCESS_TOKEN=pk.your_actual_token_here
   ```

### 2. **Test APIs** (Using curl or Postman)

#### Register as Rider
```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rider@test.com",
    "phone": "+919999999999",
    "password": "Test@123",
    "first_name": "John",
    "last_name": "Doe",
    "role": "RIDER"
  }'
```

#### Register as Driver
```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "driver@test.com",
    "phone": "+919999999998",
    "password": "Test@123",
    "first_name": "Jane",
    "last_name": "Smith",
    "role": "DRIVER",
    "license_number": "DL1234567890",
    "vehicle_tier": "ECONOMY",
    "vehicle_make": "Toyota",
    "vehicle_model": "Camry",
    "vehicle_year": 2022,
    "vehicle_plate": "RJ01AB1234"
  }'
```

#### Login
```bash
curl -X POST http://localhost:3000/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rider@test.com",
    "password": "Test@123"
  }'
```

**Save the `token` from response!**

#### Create Ride (Use token from login)
```bash
curl -X POST http://localhost:3000/v1/rides \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "pickup_location": {
      "latitude": 26.9124,
      "longitude": 75.7873
    },
    "pickup_address": "Jaipur Railway Station",
    "destination_location": {
      "latitude": 26.9200,
      "longitude": 75.8000
    },
    "destination_address": "Amber Fort",
    "vehicle_tier": "ECONOMY",
    "payment_method": "CARD"
  }'
```

---

## 📱 Frontend Integration

### What Your Frontend Needs:

1. **Get User Location**
   ```javascript
   navigator.geolocation.getCurrentPosition((position) => {
     const { latitude, longitude } = position.coords;
     // Use this for pickup_location
   });
   ```

2. **Connect WebSocket**
   ```javascript
   import io from 'socket.io-client';

   const socket = io('http://localhost:3000');

   // Register user
   socket.emit('register', {
     userId: 'user-id-from-login',
     userType: 'rider' // or 'driver'
   });

   // Listen for driver match
   socket.on('ride:driver:matched', (data) => {
     console.log('Driver found:', data.driver);
   });

   // Join ride room for live updates
   socket.emit('join:ride', rideId);

   // Track driver location in real-time
   socket.on('driver:location:update', (data) => {
     updateDriverMarkerOnMap(data.location);
   });
   ```

3. **Display Map**
   - Use Mapbox GL JS (web) or React Native Mapbox (mobile)
   - Show rider location (blue marker)
   - Show driver location (green marker) - updates every 1-2 seconds
   - Draw route between them using polyline

4. **Send Location (Drivers Only)**
   ```javascript
   // Send every 1-2 seconds when online
   setInterval(() => {
     navigator.geolocation.getCurrentPosition(async (position) => {
       await axios.post(
         `http://localhost:3000/v1/drivers/${driverId}/location`,
         {
           location: {
             latitude: position.coords.latitude,
             longitude: position.coords.longitude
           },
           speed: position.coords.speed || 0,
           heading: position.coords.heading || 0,
           accuracy: position.coords.accuracy || 0
         },
         {
           headers: {
             Authorization: `Bearer ${token}`
           }
         }
       );
     });
   }, 1500); // 1.5 seconds
   ```

---

## 🗺️ Map Integration Examples

### Web (Mapbox GL JS)
```html
<script src='https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.js'></script>
<link href='https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.css' rel='stylesheet' />

<div id='map' style='width: 100%; height: 100vh;'></div>

<script>
mapboxgl.accessToken = 'YOUR_MAPBOX_TOKEN';
const map = new mapboxgl.Map({
  container: 'map',
  style: 'mapbox://styles/mapbox/streets-v12',
  center: [75.7873, 26.9124],
  zoom: 12
});

// Add rider marker
const riderMarker = new mapboxgl.Marker({ color: 'blue' })
  .setLngLat([75.7873, 26.9124])
  .addTo(map);

// Add driver marker (updates in real-time)
const driverMarker = new mapboxgl.Marker({ color: 'green' })
  .setLngLat([75.7873, 26.9124])
  .addTo(map);

// Update driver location from WebSocket
socket.on('driver:location:update', (data) => {
  driverMarker.setLngLat([
    data.location.longitude,
    data.location.latitude
  ]);
});
</script>
```

### React Native (Mobile)
```bash
npm install @rnmapbox/maps react-native-geolocation-service socket.io-client
```

```javascript
import Mapbox from '@rnmapbox/maps';
import Geolocation from 'react-native-geolocation-service';

Mapbox.setAccessToken('YOUR_MAPBOX_TOKEN');

function RideMap() {
  const [driverLocation, setDriverLocation] = useState(null);

  useEffect(() => {
    const socket = io('http://YOUR_SERVER_IP:3000');

    socket.on('driver:location:update', (data) => {
      setDriverLocation(data.location);
    });
  }, []);

  return (
    <Mapbox.MapView style={{ flex: 1 }}>
      <Mapbox.Camera zoomLevel={14} centerCoordinate={[75.7873, 26.9124]} />

      {driverLocation && (
        <Mapbox.PointAnnotation
          id="driver"
          coordinate={[driverLocation.longitude, driverLocation.latitude]}
        />
      )}
    </Mapbox.MapView>
  );
}
```

---

## 📊 Flow Diagram

### Rider Flow:
1. **Register/Login** → Get JWT token
2. **Share Live Location** → GPS from device
3. **Select Destination** → Using map or address search
4. **Create Ride** → Backend searches for nearby drivers
5. **Get Driver Match** → Via WebSocket notification
6. **Track Driver** → Real-time location updates (1-2 times/sec)
7. **Trip Starts** → Driver arrives and starts trip
8. **Trip Ends** → Fare calculated
9. **Payment** → Process payment

### Driver Flow:
1. **Register/Login** → Get JWT token + driver profile
2. **Go Online** → Status changes to ONLINE
3. **Send Location** → Every 1-2 seconds to backend
4. **Receive Ride Request** → Via WebSocket (15 sec timeout)
5. **Accept Ride** → Lock ride, navigate to rider
6. **Arrive & Start Trip** → Update status
7. **End Trip** → Fare calculated, go back online

---

## 🔑 Important Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/v1/auth/register` | Register rider/driver | No |
| POST | `/v1/auth/login` | Login | No |
| GET | `/v1/auth/me` | Get profile | Yes |
| GET | `/v1/geocoding/search` | Search places | No |
| GET | `/v1/geocoding/reverse` | Address from GPS | No |
| POST | `/v1/geocoding/route` | Get route with polyline | No |
| POST | `/v1/rides` | Create ride | Yes (Rider) |
| GET | `/v1/rides/:id` | Get ride status | No |
| POST | `/v1/drivers/:id/location` | Update driver location | No |
| POST | `/v1/drivers/:id/accept` | Accept ride | No |
| POST | `/v1/trips/:id/end` | End trip | No |
| POST | `/v1/payments` | Process payment | No |

---

## 🎮 WebSocket Events

### Events to Emit:
- `register` - Register user when connecting
- `join:ride` - Join ride room for updates
- `driver:location` - Send driver location (from mobile)

### Events to Listen:
- `ride:requested` - (Driver) New ride available
- `ride:driver:matched` - (Rider) Driver assigned
- `driver:location:update` - (Rider) Driver's real-time location
- `trip:started` - Trip has started
- `trip:ended` - Trip has ended
- `payment:completed` - Payment successful

---

## 📚 Full Documentation

- **Complete API Guide:** `API_DOCUMENTATION.md`
- **Detailed Setup:** `SETUP_GUIDE.md`
- **This Guide:** `QUICK_START.md`

---

## 🚨 Common Issues

### "Geocoding not working"
→ Add Mapbox token in `.env`:
```
MAPBOX_ACCESS_TOKEN=pk.your_token_here
```

### "Database error"
→ Initialize database:
```bash
docker exec -i ride-hailing-postgres psql -U rideadmin -d ride_hailing < database/init.sql
```

### "WebSocket not connecting"
→ Check server is running:
```bash
curl http://localhost:3000/v1/health
```

---

## ✨ Features Implemented

✅ **No Dummy Data** - Real authentication required
✅ **Live Location** - From device GPS (riders & drivers)
✅ **Map Selection** - Pick pickup/destination on map
✅ **Address Autocomplete** - Search places API
✅ **Real Notifications** - WebSocket to online drivers
✅ **Live Tracking** - 1-2 updates/second
✅ **Route Display** - Polyline between rider & driver
✅ **OLA/Uber Style** - Complete ride flow

---

## 🎯 Next Steps

1. **Get Mapbox Token** (free, 100k requests/month)
2. **Build Your Frontend** (React Native recommended)
3. **Test with Real Devices** (2 phones - 1 rider, 1 driver)
4. **Add Features:**
   - Payment gateway (Stripe/Razorpay)
   - Push notifications (Firebase)
   - Ride history
   - Driver ratings

---

## 💡 Tips

- Use React Native or Flutter for mobile app
- Enable location permissions on mobile
- Test with 2 devices simultaneously
- Driver location updates work best at 1.5 second intervals
- Use production Mapbox token for deployment

---

**Server Status:** http://localhost:3000/v1/health

**Need Help?** Check `API_DOCUMENTATION.md` and `SETUP_GUIDE.md`

🚀 **You're all set! Start building your frontend now.**
