# 🚗 Ride Hailing System - Complete Setup Guide

This guide will help you set up the complete ride-hailing system like Uber/Ola with real authentication, live location tracking, and map integration.

---

## 📋 Prerequisites

- Node.js (v18 or higher)
- Docker & Docker Compose
- A Mapbox account (free) OR Google Cloud account
- A mobile/web app for testing (or use Postman + Socket.io client)

---

## 🛠️ Step 1: Install Dependencies

```bash
cd /Users/akshat/Desktop/Rider/BE
npm install
```

---

## 🗄️ Step 2: Setup Database

### Start PostgreSQL and Redis
```bash
docker-compose up -d
```

This will start:
- PostgreSQL on port 5432
- Redis on port 6379

### Initialize Database Schema
```bash
docker exec -i ride-hailing-postgres psql -U rideadmin -d ride_hailing < database/init.sql
```

### Verify Database
```bash
docker exec ride-hailing-postgres psql -U rideadmin -d ride_hailing -c "SELECT COUNT(*) FROM drivers;"
```

---

## 🗺️ Step 3: Get Map API Keys

You have two options:

### Option A: Mapbox (Recommended - Free)

1. Sign up at: https://account.mapbox.com/
2. Go to: https://account.mapbox.com/access-tokens/
3. Create a new token with default public scopes
4. Copy the token (starts with `pk.`)

### Option B: Google Maps

1. Go to: https://console.cloud.google.com/
2. Create a new project
3. Enable these APIs:
   - Places API
   - Geocoding API
   - Directions API
4. Create credentials → API Key
5. Copy the API key

---

## ⚙️ Step 4: Configure Environment

Edit the `.env` file and add your API keys:

### For Mapbox:
```bash
GEOCODING_PROVIDER=mapbox
MAPBOX_ACCESS_TOKEN=pk.your_actual_token_here
```

### For Google Maps:
```bash
GEOCODING_PROVIDER=google
GOOGLE_MAPS_API_KEY=your_actual_api_key_here
```

---

## 🚀 Step 5: Start the Server

```bash
npm start
```

You should see:
```
========================================
🚗 Ride Hailing Server Started
========================================
Environment: development
Server running on port: 3000
API Base URL: http://localhost:3000/v1
WebSocket URL: http://localhost:3000/socket.io
Health Check: http://localhost:3000/v1/health
========================================
```

---

## ✅ Step 6: Test the System

### Test 1: Health Check
```bash
curl http://localhost:3000/v1/health
```

### Test 2: Register a Rider
```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rider@test.com",
    "phone": "+919876543210",
    "password": "Test@123",
    "first_name": "John",
    "last_name": "Doe",
    "role": "RIDER"
  }'
```

Save the `token` from the response.

### Test 3: Register a Driver
```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "driver@test.com",
    "phone": "+919876543211",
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

Save the `token` and `driver.driver_id` from the response.

### Test 4: Search Places
```bash
curl "http://localhost:3000/v1/geocoding/search?query=jaipur&lat=26.9124&lng=75.7873"
```

### Test 5: Create a Ride
```bash
curl -X POST http://localhost:3000/v1/rides \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_RIDER_TOKEN" \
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

## 📱 Step 7: Build Your Frontend

### Frontend Requirements

Your mobile/web app needs to:

1. **Get User's Live Location**
   - Use `navigator.geolocation` (web) or GPS APIs (mobile)
   - Request location permissions

2. **Integrate Maps**
   - Use Mapbox GL JS / React Native Mapbox
   - OR Google Maps JavaScript API / React Native Maps

3. **Connect WebSocket**
   - Use Socket.io client
   - Connect on app launch

4. **Handle Authentication**
   - Store JWT token securely
   - Send token in `Authorization` header

### Sample Frontend Flow

#### For Riders:

```javascript
// 1. Login
const { token, user } = await login(email, password);

// 2. Connect WebSocket
const socket = io('http://localhost:3000');
socket.emit('register', {
  userId: user.id,
  userType: 'rider'
});

// 3. Get current location
navigator.geolocation.getCurrentPosition(async (position) => {
  const pickupLocation = {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude
  };

  // 4. Let user select destination on map
  const destinationLocation = await selectDestinationOnMap();

  // 5. Create ride
  const ride = await createRide(pickupLocation, destinationLocation);

  // 6. Join ride room and listen for driver
  socket.emit('join:ride', ride.id);

  socket.on('ride:driver:matched', (data) => {
    console.log('Driver found:', data.driver);
    showDriverOnMap(data.driver.current_location);
  });

  // 7. Track driver in real-time
  socket.on('driver:location:update', (data) => {
    updateDriverMarker(data.location);
    drawRouteBetween(pickupLocation, data.location);
  });
});
```

#### For Drivers:

```javascript
// 1. Login as driver
const { token, user, driver } = await login(email, password);

// 2. Connect WebSocket
const socket = io('http://localhost:3000');
socket.emit('register', {
  userId: user.id,
  userType: 'driver'
});

// 3. Send location updates every 1-2 seconds
setInterval(() => {
  navigator.geolocation.getCurrentPosition(async (position) => {
    await axios.post(
      `http://localhost:3000/v1/drivers/${driver.driver_id}/location`,
      {
        location: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        },
        speed: position.coords.speed || 0,
        heading: position.coords.heading || 0,
        accuracy: position.coords.accuracy || 0
      }
    );
  });
}, 1500); // Every 1.5 seconds

// 4. Listen for ride requests
socket.on('ride:requested', (data) => {
  showRideRequest(data.ride);

  // User can accept
  if (userAccepts) {
    await axios.post(
      `http://localhost:3000/v1/drivers/${driver.driver_id}/accept`,
      { ride_id: data.ride.id }
    );
  }
});

// 5. Navigate to rider
socket.on('ride:driver:matched', (data) => {
  startNavigationTo(data.ride.pickup_location);
});
```

---

## 🗺️ Map Integration Examples

### Mapbox GL JS (Web)

```html
<!DOCTYPE html>
<html>
<head>
  <script src='https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.js'></script>
  <link href='https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.css' rel='stylesheet' />
</head>
<body>
  <div id='map' style='width: 100%; height: 100vh;'></div>

  <script>
    mapboxgl.accessToken = 'YOUR_MAPBOX_TOKEN';
    const map = new mapboxgl.Map({
      container: 'map',
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [75.7873, 26.9124], // Jaipur
      zoom: 12
    });

    // Add rider marker
    new mapboxgl.Marker({ color: 'blue' })
      .setLngLat([75.7873, 26.9124])
      .addTo(map);

    // Add driver marker (update in real-time)
    const driverMarker = new mapboxgl.Marker({ color: 'green' })
      .setLngLat([75.7873, 26.9124])
      .addTo(map);

    // Update driver location
    socket.on('driver:location:update', (data) => {
      driverMarker.setLngLat([
        data.location.longitude,
        data.location.latitude
      ]);

      // Draw route line
      drawRoute(pickupLocation, data.location);
    });

    // Draw route function
    async function drawRoute(start, end) {
      const response = await fetch(
        `http://localhost:3000/v1/geocoding/route`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: start,
            destination: end
          })
        }
      );

      const { data } = await response.json();

      // Decode polyline and add to map
      const coordinates = decodePolyline(data.polyline);

      if (map.getSource('route')) {
        map.getSource('route').setData({
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates
          }
        });
      } else {
        map.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates
            }
          }
        });

        map.addLayer({
          id: 'route',
          type: 'line',
          source: 'route',
          layout: {
            'line-join': 'round',
            'line-cap': 'round'
          },
          paint: {
            'line-color': '#3887be',
            'line-width': 5
          }
        });
      }
    }
  </script>
</body>
</html>
```

### React Native (Mobile)

```bash
npm install @rnmapbox/maps react-native-geolocation-service socket.io-client axios
```

```javascript
import Mapbox from '@rnmapbox/maps';
import Geolocation from 'react-native-geolocation-service';
import io from 'socket.io-client';

Mapbox.setAccessToken('YOUR_MAPBOX_TOKEN');

function RideScreen() {
  const [driverLocation, setDriverLocation] = useState(null);

  useEffect(() => {
    const socket = io('http://localhost:3000');

    socket.on('driver:location:update', (data) => {
      setDriverLocation(data.location);
    });

    // Send location updates (for drivers)
    const interval = setInterval(() => {
      Geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          socket.emit('driver:location', {
            driver_id: driverId,
            location: { latitude, longitude },
            ride_id: currentRideId
          });
        }
      );
    }, 1500);

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, []);

  return (
    <Mapbox.MapView style={{ flex: 1 }}>
      <Mapbox.Camera
        zoomLevel={14}
        centerCoordinate={[75.7873, 26.9124]}
      />

      {/* Driver Marker */}
      {driverLocation && (
        <Mapbox.PointAnnotation
          id="driver"
          coordinate={[driverLocation.longitude, driverLocation.latitude]}
        >
          <View style={styles.driverMarker} />
        </Mapbox.PointAnnotation>
      )}
    </Mapbox.MapView>
  );
}
```

---

## 🔧 Troubleshooting

### Issue: Database connection failed
```bash
# Check if PostgreSQL is running
docker ps | grep postgres

# Restart database
docker-compose restart postgres
```

### Issue: Redis connection failed
```bash
# Check if Redis is running
docker ps | grep redis

# Restart Redis
docker-compose restart redis
```

### Issue: Geocoding API not working
- Check if you added the API key in `.env`
- For Mapbox: Token should start with `pk.`
- For Google: Enable required APIs in Google Cloud Console

### Issue: WebSocket not connecting
- Make sure server is running on correct port
- Check CORS settings in server.js
- Verify socket.io client version matches server version

---

## 📚 Next Steps

1. **Test with real devices:** Use your phone's GPS
2. **Add more features:**
   - Ride history
   - Payment integration (Stripe/Razorpay)
   - Push notifications (Firebase)
   - Ratings and reviews
3. **Deploy to production:**
   - Use environment variables
   - Setup SSL certificates
   - Use production database
   - Deploy to AWS/Google Cloud/DigitalOcean

---

## 🎯 Summary

You now have a complete ride-hailing system with:

✅ User authentication (riders and drivers)
✅ Live location tracking (1-2 updates per second)
✅ Real-time notifications via WebSocket
✅ Map integration (Mapbox/Google Maps)
✅ Address autocomplete and geocoding
✅ Route calculation with polylines
✅ Ride matching algorithm
✅ Trip management
✅ Payment flow

Happy coding! 🚀
