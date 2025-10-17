# Ride Hailing System - API Documentation

## Overview
This is a complete ride-hailing backend system similar to Uber/Ola with real-time features, authentication, live location tracking, and map integration.

## Base URL
```
http://localhost:3000/v1
```

---

## 🔐 Authentication

### 1. Register User
Register as a Rider or Driver.

**Endpoint:** `POST /auth/register`

**Request Body (Rider):**
```json
{
  "email": "rider@example.com",
  "phone": "+919876543210",
  "password": "SecurePass123",
  "first_name": "John",
  "last_name": "Doe",
  "role": "RIDER"
}
```

**Request Body (Driver):**
```json
{
  "email": "driver@example.com",
  "phone": "+919876543211",
  "password": "SecurePass123",
  "first_name": "Jane",
  "last_name": "Smith",
  "role": "DRIVER",
  "license_number": "DL1234567890",
  "vehicle_tier": "ECONOMY",
  "vehicle_make": "Toyota",
  "vehicle_model": "Camry",
  "vehicle_year": 2022,
  "vehicle_plate": "RJ01AB1234"
}
```

**Response:**
```json
{
  "success": true,
  "message": "RIDER registered successfully",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "rider@example.com",
      "phone": "+919876543210",
      "first_name": "John",
      "last_name": "Doe",
      "role": "RIDER"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 2. Login
**Endpoint:** `POST /auth/login`

**Request Body:**
```json
{
  "email": "rider@example.com",
  "password": "SecurePass123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "rider@example.com",
      "phone": "+919876543210",
      "first_name": "John",
      "last_name": "Doe",
      "role": "RIDER"
    },
    "driver": null,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Note:** For drivers, `driver` field contains vehicle and profile information.

### 3. Get Profile
**Endpoint:** `GET /auth/me`

**Headers:**
```
Authorization: Bearer <your_jwt_token>
```

---

## 🗺️ Geocoding & Maps

### 1. Search Places (Autocomplete)
**Endpoint:** `GET /geocoding/search?query=jaipur&lat=26.9124&lng=75.7873`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "place.123",
      "name": "Jaipur Railway Station, Jaipur",
      "address": "Jaipur Railway Station, Jaipur",
      "coordinates": {
        "latitude": 26.9124,
        "longitude": 75.7873
      }
    }
  ]
}
```

### 2. Reverse Geocode
Get address from coordinates.

**Endpoint:** `GET /geocoding/reverse?lat=26.9124&lng=75.7873`

**Response:**
```json
{
  "success": true,
  "data": {
    "address": "Jaipur Railway Station, Station Road, Jaipur",
    "latitude": 26.9124,
    "longitude": 75.7873
  }
}
```

### 3. Get Route with Polyline
**Endpoint:** `POST /geocoding/route`

**Request Body:**
```json
{
  "origin": {
    "latitude": 26.9124,
    "longitude": 75.7873
  },
  "destination": {
    "latitude": 26.9200,
    "longitude": 75.8000
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "distance_km": 5.2,
    "duration_minutes": 12,
    "polyline": "encoded_polyline_string...",
    "steps": [
      {
        "distance": "1.5 km",
        "duration": "3 min",
        "instruction": "Head north on Station Road"
      }
    ]
  }
}
```

---

## 🚗 Ride Management

### 1. Create Ride
**Endpoint:** `POST /rides`

**Headers:**
```
Authorization: Bearer <rider_jwt_token>
```

**Request Body:**
```json
{
  "pickup_location": {
    "latitude": 26.9124,
    "longitude": 75.7873
  },
  "pickup_address": "Jaipur Railway Station",
  "destination_location": {
    "latitude": 26.9200,
    "longitude": 75.8000
  },
  "destination_address": "Amber Fort, Jaipur",
  "vehicle_tier": "ECONOMY",
  "payment_method": "CARD"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Ride created successfully. Searching for drivers...",
  "data": {
    "id": "ride-uuid",
    "rider_id": "rider-uuid",
    "status": "SEARCHING",
    "estimated_fare": 120.50,
    "surge_multiplier": 1.0,
    ...
  }
}
```

### 2. Get Ride Status
**Endpoint:** `GET /rides/:rideId`

---

## 👨‍✈️ Driver Operations

### 1. Update Driver Location
Drivers should send location updates every 1-2 seconds when online.

**Endpoint:** `POST /drivers/:driverId/location`

**Request Body:**
```json
{
  "location": {
    "latitude": 26.9124,
    "longitude": 75.7873
  },
  "speed": 45.5,
  "heading": 180,
  "accuracy": 5.0,
  "request_id": "unique-request-id-123"
}
```

**Note:** `request_id` is optional but recommended for idempotency.

### 2. Accept Ride
**Endpoint:** `POST /drivers/:driverId/accept`

**Request Body:**
```json
{
  "ride_id": "ride-uuid"
}
```

---

## 🌐 WebSocket Integration

### Connection
```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:3000', {
  path: '/socket.io',
  transports: ['websocket']
});

// Register user
socket.emit('register', {
  userId: 'user-uuid',
  userType: 'rider' // or 'driver'
});

socket.on('registered', (data) => {
  console.log('Registered:', data);
});
```

### Events to Listen (Rider)

#### 1. Driver Matched
```javascript
socket.on('ride:driver:matched', (data) => {
  console.log('Driver matched:', data);
  /* data = {
    ride_id: "...",
    driver: {
      id: "...",
      name: "...",
      rating: 4.8,
      vehicle: "Toyota Camry",
      vehicle_plate: "...",
      phone: "...",
      current_location: { latitude: ..., longitude: ... }
    },
    timestamp: "..."
  } */
});
```

#### 2. Driver Location Updates (Live)
Join ride room first:
```javascript
socket.emit('join:ride', rideId);

socket.on('driver:location:update', (data) => {
  // Update map marker in real-time
  updateDriverMarker(data.location);
  /* data = {
    driver_id: "...",
    location: { latitude: ..., longitude: ... },
    timestamp: "..."
  } */
});
```

#### 3. Trip Started
```javascript
socket.on('trip:started', (data) => {
  console.log('Trip started:', data);
});
```

#### 4. Trip Ended
```javascript
socket.on('trip:ended', (data) => {
  console.log('Trip ended:', data);
  console.log('Fare:', data.fare);
});
```

### Events to Listen (Driver)

#### 1. Ride Request
```javascript
socket.on('ride:requested', (data) => {
  console.log('New ride request:', data);
  /* data = {
    ride: {
      id: "...",
      pickup_location: {...},
      destination_location: {...},
      estimated_fare: ...
    },
    expires_at: "...",
    timestamp: "..."
  } */

  // Accept or reject within 15 seconds
});
```

#### 2. Send Location Updates
```javascript
// Send every 1-2 seconds when driving
setInterval(() => {
  navigator.geolocation.getCurrentPosition((position) => {
    socket.emit('driver:location', {
      driver_id: driverId,
      location: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      },
      ride_id: currentRideId // if active ride
    });
  });
}, 1500); // 1.5 seconds
```

---

## 📱 Frontend Implementation Example

### React Native / React Web

```javascript
import { useEffect, useState } from 'react';
import io from 'socket.io-client';
import axios from 'axios';

const API_BASE = 'http://localhost:3000/v1';
let socket;

// 1. Authentication
async function login(email, password) {
  const response = await axios.post(`${API_BASE}/auth/login`, {
    email,
    password
  });

  const { token, user } = response.data.data;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));

  return { token, user };
}

// 2. Initialize WebSocket
function initSocket(userId, userType) {
  socket = io('http://localhost:3000', {
    path: '/socket.io'
  });

  socket.emit('register', { userId, userType });
}

// 3. Request Ride (Rider)
async function requestRide(pickupLocation, destinationLocation) {
  const token = localStorage.getItem('token');

  const response = await axios.post(
    `${API_BASE}/rides`,
    {
      pickup_location: pickupLocation,
      pickup_address: await getAddress(pickupLocation),
      destination_location: destinationLocation,
      destination_address: await getAddress(destinationLocation),
      vehicle_tier: 'ECONOMY',
      payment_method: 'CARD'
    },
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  return response.data.data;
}

// 4. Get Address from Coordinates
async function getAddress(location) {
  const response = await axios.get(
    `${API_BASE}/geocoding/reverse`,
    {
      params: {
        lat: location.latitude,
        lng: location.longitude
      }
    }
  );
  return response.data.data.address;
}

// 5. Real-time Driver Location (Rider)
function trackDriver(rideId, onLocationUpdate) {
  socket.emit('join:ride', rideId);

  socket.on('driver:location:update', (data) => {
    onLocationUpdate(data.location);
  });
}

// 6. Send Location Updates (Driver)
function startSendingLocation(driverId, rideId) {
  const locationInterval = setInterval(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        socket.emit('driver:location', {
          driver_id: driverId,
          location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          },
          ride_id: rideId
        });
      });
    }
  }, 1500); // Every 1.5 seconds

  return locationInterval;
}
```

---

## 🗺️ Map Integration

### Using Mapbox (Free)

1. **Sign up:** https://account.mapbox.com/
2. **Get Access Token:** Create a token with default public scopes
3. **Add to `.env`:**
```
GEOCODING_PROVIDER=mapbox
MAPBOX_ACCESS_TOKEN=pk.your_token_here
```

### Using Google Maps

1. **Enable APIs:** Places API, Geocoding API, Directions API
2. **Get API Key:** https://console.cloud.google.com/
3. **Add to `.env`:**
```
GEOCODING_PROVIDER=google
GOOGLE_MAPS_API_KEY=your_api_key_here
```

---

## 🚀 Getting Started

### 1. Setup Database
```bash
# Run PostgreSQL and Redis
docker-compose up -d

# Initialize database
docker exec -i ride-hailing-postgres psql -U rideadmin -d ride_hailing < database/init.sql
```

### 2. Configure Environment
Edit `.env` file:
- Add Mapbox token or Google Maps API key
- Set JWT_SECRET

### 3. Start Server
```bash
npm install
npm start
```

### 4. Test API
```bash
# Health check
curl http://localhost:3000/v1/health

# Register rider
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "phone": "+919999999999",
    "password": "Test@123",
    "first_name": "Test",
    "last_name": "User",
    "role": "RIDER"
  }'
```

---

## 📊 Architecture Highlights

- **Authentication:** JWT-based with role support
- **Real-time:** Socket.IO for live updates
- **Geocoding:** Mapbox/Google Maps integration
- **Database:** PostgreSQL with PostGIS for geospatial queries
- **Caching:** Redis for driver locations and matching
- **Queue:** Bull for async tasks
- **Rate Limiting:** Protection against abuse
- **Idempotency:** Duplicate request prevention

---

## 🔒 Security

- Passwords hashed with bcrypt
- JWT tokens with expiration
- Rate limiting on all endpoints
- Input validation with express-validator
- SQL injection prevention with parameterized queries
- CORS and Helmet for security headers

---

## 📞 Support

For issues or questions, check the codebase or create an issue on GitHub.
