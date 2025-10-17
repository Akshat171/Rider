# 🚗 Ride-Sharing Platform - Complete Technical Documentation

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture](#architecture)
3. [Backend Deep Dive](#backend-deep-dive)
4. [Frontend Deep Dive](#frontend-deep-dive)
5. [Data Flow & Communication](#data-flow--communication)
6. [Trip Lifecycle](#trip-lifecycle)
7. [Payment Processing](#payment-processing)
8. [Real-time Features](#real-time-features)
9. [Security & Authentication](#security--authentication)
10. [Database Schema](#database-schema)
11. [Deployment & Scaling](#deployment--scaling)

---

## System Overview

### What is This Platform?

This is a **full-stack, real-time ride-sharing platform** similar to Uber/Lyft, built with modern web technologies. It connects **riders** who need transportation with **drivers** who provide it, handling the entire lifecycle from ride request to payment.

### Core Capabilities

- 🗺️ **Real-time GPS Tracking** - Live driver location updates
- 🔍 **Intelligent Matching** - Smart algorithm to find nearest available drivers
- 💬 **WebSocket Communication** - Instant notifications for ride events
- 💳 **Payment Processing** - Stripe integration for secure payments
- 📊 **Trip Management** - Complete trip lifecycle from start to completion
- 🔐 **Role-based Access** - Separate interfaces for Riders, Drivers, and Admins
- 📍 **Geocoding & Routing** - Mapbox/Google Maps integration for addresses and routes

---

## Architecture

### High-Level System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                         │
├─────────────────────────────────────────────────────────────┤
│  React Frontend (Port 3001)                                  │
│  ├─── Rider Dashboard                                        │
│  ├─── Driver Dashboard                                       │
│  ├─── Admin Dashboard                                        │
│  └─── WebSocket Client (Socket.IO)                          │
└─────────────────┬───────────────────────────────────────────┘
                  │
                  │ HTTP/HTTPS + WebSocket
                  │
┌─────────────────▼───────────────────────────────────────────┐
│                      APPLICATION LAYER                       │
├─────────────────────────────────────────────────────────────┤
│  Node.js Express Server (Port 3000)                         │
│  ├─── REST API (v1)                                         │
│  ├─── WebSocket Server (Socket.IO)                          │
│  ├─── Authentication Middleware (JWT)                       │
│  ├─── Rate Limiting                                         │
│  └─── Error Handling                                        │
└─────────────────┬───────────────────────────────────────────┘
                  │
         ┌────────┴────────┐
         │                 │
┌────────▼─────┐  ┌───────▼────────┐
│ BUSINESS     │  │ INTEGRATION    │
│ LOGIC LAYER  │  │ LAYER          │
├──────────────┤  ├────────────────┤
│ • Ride       │  │ • Stripe API   │
│   Service    │  │ • Mapbox API   │
│ • Trip       │  │ • Google Maps  │
│   Service    │  │ • Bull Queue   │
│ • Matching   │  │                │
│   Algorithm  │  │                │
│ • Payment    │  │                │
│   Service    │  │                │
└──────┬───────┘  └────────────────┘
       │
       │
┌──────▼──────────────────────────────────────────────────────┐
│                        DATA LAYER                            │
├─────────────────────────────────────────────────────────────┤
│  PostgreSQL Database        Redis Cache                     │
│  ├─── Users                 ├─── Driver Locations           │
│  ├─── Drivers               ├─── Active Sessions            │
│  ├─── Rides                 ├─── Idempotency Keys          │
│  ├─── Trips                 └─── Rate Limiting              │
│  ├─── Payments                                              │
│  └─── Driver Locations                                      │
└─────────────────────────────────────────────────────────────┘
```

### Technology Stack

#### Backend
- **Runtime:** Node.js v18+
- **Framework:** Express.js
- **Database:** PostgreSQL 14+
- **Cache:** Redis 7+
- **WebSocket:** Socket.IO
- **Queue:** Bull (Redis-based)
- **Payment:** Stripe
- **Auth:** JWT (jsonwebtoken)
- **Validation:** express-validator
- **ORM/Query:** Raw SQL with pg (PostgreSQL client)

#### Frontend
- **Framework:** React 18+ with TypeScript
- **Routing:** React Router DOM v6
- **State Management:** React Context API + Local State
- **HTTP Client:** Axios
- **WebSocket Client:** Socket.IO Client
- **Maps:** React Leaflet
- **Payment UI:** Stripe React Elements
- **Styling:** CSS Modules

---

## Backend Deep Dive

### Directory Structure

```
BE/
├── src/
│   ├── config/
│   │   ├── constants.js          # System-wide constants
│   │   ├── database.js            # PostgreSQL connection
│   │   └── redis.js               # Redis connection
│   │
│   ├── middleware/
│   │   ├── auth.js                # JWT verification
│   │   ├── errorHandler.js        # Global error handling
│   │   ├── rateLimiter.js         # Rate limiting
│   │   └── validation.js          # Request validation
│   │
│   ├── controllers/
│   │   ├── authController.js      # Register, login, logout
│   │   ├── rideController.js      # Ride operations
│   │   ├── tripController.js      # Trip operations
│   │   ├── driverController.js    # Driver operations
│   │   ├── paymentController.js   # Payment operations
│   │   └── geocodingController.js # Location services
│   │
│   ├── services/
│   │   ├── rideService.js         # Ride business logic
│   │   ├── tripService.js         # Trip business logic
│   │   ├── matching/
│   │   │   └── matchingService.js # Driver matching algorithm
│   │   ├── payment/
│   │   │   └── paymentService.js  # Stripe integration
│   │   ├── geocoding/
│   │   │   └── geocodingService.js # Map APIs
│   │   └── queue/
│   │       └── offerQueue.js      # Ride offer queue
│   │
│   ├── repositories/
│   │   ├── userRepository.js      # User DB operations
│   │   ├── driverRepository.js    # Driver DB operations
│   │   ├── rideRepository.js      # Ride DB operations
│   │   ├── tripRepository.js      # Trip DB operations
│   │   └── paymentRepository.js   # Payment DB operations
│   │
│   ├── websocket/
│   │   └── socketHandler.js       # WebSocket event handlers
│   │
│   ├── routes/
│   │   └── index.js               # API route definitions
│   │
│   └── server.js                  # Application entry point
│
├── database/
│   └── init.sql                   # Database schema
│
└── .env                           # Environment variables
```

### How Backend Components Work Together

#### 1. **Request Flow**

```
Client Request
    ↓
Express Server (server.js)
    ↓
Rate Limiter Middleware
    ↓
Authentication Middleware (if protected route)
    ↓
Validation Middleware
    ↓
Route Handler (routes/index.js)
    ↓
Controller (e.g., rideController.js)
    ↓
Service Layer (e.g., rideService.js)
    ↓
Repository Layer (e.g., rideRepository.js)
    ↓
Database (PostgreSQL) / Cache (Redis)
    ↓
Response back to Client
```

#### 2. **Database Configuration (config/database.js)**

```javascript
// Connection Pool Pattern
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 20,                    // Maximum connections in pool
  idleTimeoutMillis: 30000,   // Close idle connections after 30s
  connectionTimeoutMillis: 2000
});

// Why Pool? Reuses connections instead of creating new ones
// for each query, improving performance significantly
```

#### 3. **Redis Configuration (config/redis.js)**

```javascript
// Redis is used for:
// 1. Caching driver locations (high-frequency updates)
// 2. Session storage
// 3. Rate limiting
// 4. Idempotency keys (prevent duplicate payments)

const redis = require('redis');

const client = redis.createClient({
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  password: process.env.REDIS_PASSWORD,
  retry_strategy: (options) => {
    // Reconnect with exponential backoff
    return Math.min(options.attempt * 100, 3000);
  }
});
```

#### 4. **Authentication Flow (middleware/auth.js)**

```javascript
// How JWT Authentication Works:

// Step 1: User logs in
POST /v1/auth/login
  ↓
authController.login validates credentials
  ↓
If valid, generate JWT token:
  const token = jwt.sign(
    { id: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  ↓
Return token to client
  ↓
Client stores token in localStorage

// Step 2: Accessing protected routes
GET /v1/rides (with Authorization header)
  ↓
verifyToken middleware intercepts request
  ↓
Extract token from header: "Bearer <token>"
  ↓
jwt.verify(token, JWT_SECRET)
  ↓
If valid, attach user to req.user
  ↓
Continue to route handler
  ↓
If invalid, return 401 Unauthorized
```

#### 5. **Ride Matching Algorithm (services/matching/matchingService.js)**

```javascript
/**
 * How Driver Matching Works:
 * 
 * 1. Get all online, verified drivers from database
 * 2. Filter drivers in Redis who updated location in last 30s
 * 3. Calculate distance from rider to each driver
 * 4. Rank drivers by:
 *    - Distance (closer = better)
 *    - Rating (higher = better)
 *    - Acceptance rate (higher = better)
 * 5. Offer ride to top drivers sequentially
 */

async findBestDriver(rideId, pickupLocation) {
  // Step 1: Get online drivers from DB
  const drivers = await driverRepository.findNearbyDrivers(
    pickupLocation.latitude,
    pickupLocation.longitude,
    maxDistance // e.g., 10km radius
  );

  // Step 2: Check Redis for recent location updates
  const activeDrivers = await this.filterActiveDrivers(drivers);

  // Step 3: Calculate distances
  const rankedDrivers = activeDrivers.map(driver => ({
    ...driver,
    distance: calculateDistance(
      pickupLocation,
      driver.currentLocation
    )
  }));

  // Step 4: Sort by score
  rankedDrivers.sort((a, b) => {
    const scoreA = this.calculateDriverScore(a);
    const scoreB = this.calculateDriverScore(b);
    return scoreB - scoreA;
  });

  // Step 5: Offer to drivers sequentially
  return await this.offerToDrivers(rideId, rankedDrivers);
}

calculateDriverScore(driver) {
  return (
    (1 / driver.distance) * 100 +     // Closer = higher score
    driver.rating * 10 +               // Better rating = higher
    driver.acceptance_rate * 5         // Better history = higher
  );
}
```

#### 6. **WebSocket Event System (websocket/socketHandler.js)**

```javascript
/**
 * WebSocket Architecture:
 * 
 * Each user connects with their user ID
 * Room naming: "user:{userId}"
 * 
 * Events:
 * - ride:new (to driver)
 * - ride:accepted (to rider)
 * - driver:arrived (to rider)
 * - trip:started (to rider)
 * - trip:ended (to rider)
 * - location:update (driver's location to rider)
 * - payment:completed (to driver)
 */

class SocketHandler {
  constructor(io) {
    this.io = io;
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log('Client connected:', socket.id);

      // User joins their personal room
      socket.on('join', ({ userId, role }) => {
        const room = `user:${userId}`;
        socket.join(room);
        console.log(`${role} ${userId} joined room ${room}`);
      });

      // Driver updates location
      socket.on('driver:location', async (data) => {
        const { driverId, latitude, longitude } = data;
        
        // Store in Redis (fast writes)
        await this.updateDriverLocation(driverId, {
          latitude,
          longitude,
          timestamp: Date.now()
        });

        // Broadcast to rider if driver has active ride
        const activeRide = await this.getActiveRide(driverId);
        if (activeRide) {
          this.io.to(`user:${activeRide.rider_id}`).emit(
            'driver:location:update',
            { latitude, longitude }
          );
        }
      });

      socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
      });
    });
  }

  // Send ride offer to driver
  offerRideToDriver(userId, driverId, rideDetails) {
    this.io.to(`user:${userId}`).emit('ride:new', {
      rideId: rideDetails.id,
      pickup: rideDetails.pickup_location,
      destination: rideDetails.destination_location,
      fare: rideDetails.estimated_fare,
      riderName: rideDetails.rider_name
    });
  }

  // Notify rider that driver accepted
  notifyRiderDriverAssigned(riderId, driverInfo) {
    this.io.to(`user:${riderId}`).emit('ride:accepted', {
      driver: driverInfo,
      estimatedArrival: driverInfo.eta
    });
  }
}
```

#### 7. **Payment Processing (services/payment/paymentService.js)**

```javascript
/**
 * Stripe Payment Flow:
 * 
 * 1. Trip ends
 * 2. Create Payment Intent with trip amount
 * 3. Return client_secret to frontend
 * 4. Frontend shows Stripe payment form
 * 5. User enters card and submits
 * 6. Stripe processes payment
 * 7. Webhook notifies backend of success/failure
 * 8. Update payment status in database
 * 9. Notify driver via WebSocket
 */

async createPaymentIntent(tripId, riderId) {
  // Get trip details
  const trip = await tripRepository.findById(tripId);
  
  // Create Stripe Payment Intent
  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(trip.total_fare * 100), // Convert to cents
    currency: 'inr',
    metadata: {
      trip_id: tripId,
      rider_id: riderId,
      driver_id: trip.driver_id
    },
    automatic_payment_methods: {
      enabled: true
    }
  });

  // Store payment record
  await paymentRepository.create({
    trip_id: tripId,
    rider_id: riderId,
    amount: trip.total_fare,
    stripe_payment_intent_id: paymentIntent.id,
    status: 'PENDING'
  });

  return {
    client_secret: paymentIntent.client_secret,
    amount: trip.total_fare
  };
}

async handleWebhook(event) {
  if (event.type === 'payment_intent.succeeded') {
    const paymentIntent = event.data.object;
    
    // Update payment status
    await paymentRepository.updateByStripeId(
      paymentIntent.id,
      { status: 'COMPLETED' }
    );

    // Notify driver via WebSocket
    const trip = await tripRepository.findById(
      paymentIntent.metadata.trip_id
    );
    
    global.socketHandler.notifyPaymentCompletedToDriver(
      trip.driver_user_id,
      {
        amount: trip.total_fare,
        tripId: trip.id
      }
    );
  }
}
```

---

## Frontend Deep Dive

### Directory Structure

```
frontend/src/
├── components/
│   ├── Card.tsx                   # Reusable card component
│   ├── Button.tsx                 # Reusable button component
│   ├── Map.tsx                    # Leaflet map wrapper
│   ├── TripCompletionModal.tsx    # Trip summary modal
│   ├── PaymentModal.tsx           # Stripe payment modal
│   ├── RideHistory.tsx            # Past rides list
│   └── PaymentNotification.tsx    # Driver payment alert
│
├── pages/
│   ├── Login.tsx                  # Login page
│   ├── Register.tsx               # Registration page
│   ├── RiderDashboard.tsx         # Rider interface
│   ├── DriverDashboard.tsx        # Driver interface
│   └── AdminDashboard.tsx         # Admin interface
│
├── context/
│   └── AuthContext.tsx            # Global auth state
│
├── services/
│   ├── api.ts                     # Axios HTTP client
│   └── socket.ts                  # Socket.IO client
│
├── types/
│   └── index.ts                   # TypeScript types
│
├── App.tsx                        # Main app component
└── index.tsx                      # React entry point
```

### How Frontend Components Work

#### 1. **Authentication Context (context/AuthContext.tsx)**

```typescript
/**
 * Global Authentication State Management
 * 
 * Provides user data and auth functions to entire app
 * Uses React Context API for state sharing
 */

interface AuthContextType {
  user: User | null;
  login: (credentials) => Promise<void>;
  register: (userData) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);

  // Load user from localStorage on mount
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const storedToken = localStorage.getItem('token');
    
    if (storedUser && storedToken) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const login = async (credentials) => {
    // Call API
    const response = await api.post('/auth/login', credentials);
    
    // Store token and user
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('user', JSON.stringify(response.data.user));
    
    setUser(response.data.user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
```

#### 2. **API Client (services/api.ts)**

```typescript
/**
 * Centralized HTTP Client
 * 
 * - Automatically adds JWT token to requests
 * - Handles errors globally
 * - Provides typed API methods
 */

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000/v1',
  timeout: 30000
});

// Request Interceptor - Add Auth Token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response Interceptor - Handle Errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired, redirect to login
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Typed API Methods
export const rideAPI = {
  createRide: (data) => apiClient.post('/rides', data),
  getRideById: (id) => apiClient.get(`/rides/${id}`),
  cancelRide: (id) => apiClient.post(`/rides/${id}/cancel`)
};

export const tripAPI = {
  startTrip: (data) => apiClient.post('/trips/start', data),
  endTrip: (id, data) => apiClient.post(`/trips/${id}/end`, data)
};
```

#### 3. **WebSocket Client (services/socket.ts)**

```typescript
/**
 * Socket.IO Client Wrapper
 * 
 * - Manages connection lifecycle
 * - Provides typed event listeners
 * - Handles reconnection
 */

class SocketService {
  private socket: Socket | null = null;

  connect(userId: string, role: 'rider' | 'driver') {
    this.socket = io('http://localhost:3000', {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5
    });

    this.socket.on('connect', () => {
      console.log('✅ WebSocket connected');
      
      // Join user's personal room
      this.socket.emit('join', { userId, role });
    });

    this.socket.on('disconnect', () => {
      console.log('❌ WebSocket disconnected');
    });
  }

  // Event Listeners
  onRideOffered(callback: (data) => void) {
    this.socket?.on('ride:new', callback);
  }

  onDriverAssigned(callback: (data) => void) {
    this.socket?.on('ride:accepted', callback);
  }

  onLocationUpdate(callback: (data) => void) {
    this.socket?.on('driver:location:update', callback);
  }

  // Emit Events
  updateLocation(data: { driverId, latitude, longitude }) {
    this.socket?.emit('driver:location', data);
  }

  disconnect() {
    this.socket?.disconnect();
  }
}

export default new SocketService();
```

#### 4. **Rider Dashboard State Management**

```typescript
/**
 * RiderDashboard.tsx
 * 
 * Complex state management for:
 * - Ride request flow
 * - Driver tracking
 * - Trip status updates
 * - Payment modals
 * - Ride history
 */

const RiderDashboard = () => {
  // Location States
  const [currentLocation, setCurrentLocation] = useState(null);
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  
  // Ride States
  const [activeRide, setActiveRide] = useState(null);
  const [driverLocation, setDriverLocation] = useState(null);
  
  // Modal States
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [completedTrip, setCompletedTrip] = useState(null);
  
  // History State
  const [rideHistory, setRideHistory] = useState([]);

  // Initialize WebSocket on mount
  useEffect(() => {
    if (user) {
      socketService.connect(user.id, 'rider');

      // Listen for driver assignment
      socketService.onDriverAssigned((data) => {
        setActiveRide(prev => ({
          ...prev,
          status: 'DRIVER_ASSIGNED',
          driver: data.driver
        }));
      });

      // Listen for trip completion
      socketService.onTripEnded((data) => {
        setCompletedTrip({
          ...data.trip,
          pickup_address: activeRide.pickup_address,
          destination_address: activeRide.destination_address
        });
        setActiveRide(null);
        setShowCompletionModal(true);
      });

      // Listen for driver location updates
      socketService.onLocationUpdate((data) => {
        setDriverLocation(data);
      });
    }

    return () => socketService.disconnect();
  }, [user]);

  // Request ride
  const handleRequestRide = async () => {
    const response = await rideAPI.createRide({
      pickup_location: {
        latitude: pickupCoords.lat,
        longitude: pickupCoords.lng,
        address: pickup
      },
      destination_location: {
        latitude: destCoords.lat,
        longitude: destCoords.lng,
        address: destination
      }
    });

    setActiveRide(response.data.ride);
  };

  // Handle payment success
  const handlePaymentSuccess = () => {
    // Add trip to history
    setRideHistory(prev => [
      {
        ...completedTrip,
        status: 'COMPLETED',
        completed_at: new Date().toISOString()
      },
      ...prev
    ]);

    // Close modals
    setShowPaymentModal(false);
    setCompletedTrip(null);
  };

  return (
    <div>
      {/* Map showing driver location */}
      <Map
        center={currentLocation}
        markers={[
          driverLocation && { position: driverLocation, type: 'driver' }
        ]}
      />

      {/* Ride request form */}
      {!activeRide && (
        <RideRequestForm
          onSubmit={handleRequestRide}
        />
      )}

      {/* Active ride status */}
      {activeRide && (
        <RideStatus ride={activeRide} />
      )}

      {/* Trip completion modal */}
      {showCompletionModal && (
        <TripCompletionModal
          tripData={completedTrip}
          onProceedToPayment={() => {
            setShowCompletionModal(false);
            setShowPaymentModal(true);
          }}
        />
      )}

      {/* Payment modal */}
      {showPaymentModal && (
        <PaymentModal
          tripId={completedTrip.id}
          amount={completedTrip.total_fare}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* Ride history */}
      <RideHistory rides={rideHistory} />
    </div>
  );
};
```

---

## Data Flow & Communication

### 1. **Ride Request Flow**

```
Rider Action: Click "Request Ride"
    ↓
Frontend: RiderDashboard.tsx
    └─> Call rideAPI.createRide({ pickup, destination })
    ↓
HTTP POST /v1/rides
    ↓
Backend: rideController.createRide
    └─> Validate request data
    └─> Call rideService.createRide()
    ↓
rideService.createRide()
    └─> Save ride to database (status: SEARCHING)
    └─> Call matchingService.findBestDriver()
    ↓
matchingService.findBestDriver()
    └─> Query nearby drivers from PostgreSQL
    └─> Filter active drivers from Redis
    └─> Calculate distances & scores
    └─> Add to offer queue (Bull)
    ↓
offerQueue.process()
    └─> Offer ride to Driver #1 via WebSocket
    ↓
WebSocket: socketHandler.offerRideToDriver()
    └─> Emit 'ride:new' to driver's room
    ↓
Driver Frontend: DriverDashboard.tsx
    └─> socketService.onRideOffered() fires
    └─> Show ride offer modal
    ↓
Driver Action: Click "Accept"
    ↓
HTTP POST /v1/rides/:id/accept
    ↓
Backend: rideController.acceptRide
    └─> Update ride status to DRIVER_ASSIGNED
    └─> Update driver status to BUSY
    └─> Emit 'ride:accepted' to rider
    ↓
Rider Frontend: RiderDashboard.tsx
    └─> socketService.onDriverAssigned() fires
    └─> Update UI with driver info
    └─> Show "Driver on the way"
```

### 2. **Real-time Location Tracking**

```
Driver Movement:
    ↓
Browser Geolocation API
    └─> navigator.geolocation.watchPosition()
    └─> Fires every few seconds with new coordinates
    ↓
Frontend: DriverDashboard.tsx
    └─> socketService.updateLocation({
          driverId,
          latitude,
          longitude
        })
    ↓
WebSocket Emit: 'driver:location'
    ↓
Backend: socketHandler
    └─> Receive 'driver:location' event
    └─> Store in Redis:
        Key: `driver:location:${driverId}`
        Value: { lat, lng, timestamp }
        TTL: 60 seconds (auto-expires)
    └─> Find active ride for this driver
    └─> Emit 'driver:location:update' to rider's room
    ↓
Rider Frontend: RiderDashboard.tsx
    └─> socketService.onLocationUpdate() fires
    └─> Update map marker position
    └─> Smooth animation of driver icon
```

### 3. **Trip Lifecycle**

```
Driver: "I've Arrived" button
    ↓
POST /v1/drivers/:id/arrived
    ↓
Backend: Update ride.status = 'DRIVER_ARRIVED'
    └─> Emit 'driver:arrived' to rider
    ↓
Rider sees: "Driver has arrived"

─────────────────────────────────

Driver: "Start Trip" button
    ↓
POST /v1/trips/start { ride_id }
    ↓
Backend: tripService.startTrip()
    └─> Create trip record
    └─> Update ride.status = 'TRIP_STARTED'
    └─> Set trip.started_at = NOW()
    └─> Emit 'trip:started' to rider
    ↓
Rider sees: "Trip in progress"

─────────────────────────────────

Driver: "End Trip" button
    └─> Enter distance & duration
    ↓
POST /v1/trips/:id/end { distance_km, duration_minutes }
    ↓
Backend: tripService.endTrip()
    └─> Calculate fare:
        base_fare = 50
        distance_fare = distance_km * 10
        time_fare = duration_minutes * 2
        total = base + distance + time
    └─> Update trip:
        - ended_at = NOW()
        - distance_km
        - duration_minutes
        - total_fare
    └─> Update ride.status = 'COMPLETED'
    └─> Set driver.status = 'ONLINE' (available again)
    └─> Emit 'trip:ended' to rider
    ↓
Rider Frontend:
    └─> Trip Completion Modal appears
    └─> Shows trip summary & fare breakdown
    ↓
Rider: "Proceed to Payment"
    ↓
POST /v1/payments/create-intent { trip_id }
    ↓
Backend: paymentService.createPaymentIntent()
    └─> stripe.paymentIntents.create({ amount })
    └─> Return client_secret
    ↓
Frontend: PaymentModal
    └─> Stripe Elements loads
    └─> User enters card: 4242 4242 4242 4242
    └─> Click "Pay"
    └─> Stripe processes payment
    ↓
Stripe Webhook → POST /v1/payments/webhook
    ↓
Backend: paymentService.handleWebhook()
    └─> Verify signature
    └─> Update payment.status = 'COMPLETED'
    └─> Emit 'payment:completed' to driver
    ↓
Driver sees: "Payment received: ₹138"
    ↓
Rider: Trip added to Ride History
```

---

## Payment Processing

### Stripe Integration Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    PAYMENT FLOW                         │
└─────────────────────────────────────────────────────────┘

1. Trip Ends
   ├─> Backend calculates total_fare
   └─> Sends trip data to Rider via WebSocket

2. Rider Sees Trip Completion Modal
   ├─> Shows fare breakdown
   └─> Button: "Proceed to Payment"

3. Click "Proceed to Payment"
   ├─> POST /v1/payments/create-intent
   │   {
   │     trip_id: "uuid",
   │     rider_id: "uuid"
   │   }
   │
   └─> Backend Creates Stripe Payment Intent
       ├─> stripe.paymentIntents.create({
       │     amount: total_fare * 100,  // Convert to cents
       │     currency: 'inr',
       │     metadata: { trip_id, rider_id, driver_id }
       │   })
       │
       └─> Returns { client_secret, amount }

4. Frontend Loads Stripe Payment Form
   ├─> <Elements stripe={stripePromise}>
   │     <CardElement />
   │   </Elements>
   │
   └─> User enters card details

5. User Clicks "Pay"
   ├─> stripe.confirmCardPayment(client_secret, {
   │     payment_method: { card: cardElement }
   │   })
   │
   └─> Stripe Processes Payment

6. Stripe Sends Webhook to Backend
   ├─> POST /v1/payments/webhook
   │   Event: payment_intent.succeeded
   │
   └─> Backend Verifies Signature
       ├─> stripe.webhooks.constructEvent()
       │
       └─> If valid:
           ├─> Update payment.status = 'COMPLETED'
           ├─> Log transaction
           └─> Emit 'payment:completed' to driver

7. Frontend Receives Success
   ├─> Close payment modal
   ├─> Add trip to ride history
   └─> Show success message

8. Driver Receives Notification
   └─> WebSocket: 'payment:completed'
       └─> Shows: "Payment received: ₹138"
```

### Security Measures

```javascript
// 1. Idempotency - Prevent Duplicate Payments
const idempotencyKey = `payment:${tripId}:${riderId}`;
const existing = await redis.get(idempotencyKey);

if (existing) {
  return existing; // Return cached result
}

// Process payment...
await redis.setex(idempotencyKey, 300, result); // Cache 5 min

// 2. Webhook Signature Verification
const signature = req.headers['stripe-signature'];
const event = stripe.webhooks.constructEvent(
  req.body,
  signature,
  WEBHOOK_SECRET
);
// Throws error if signature invalid

// 3. Amount Validation
const trip = await tripRepository.findById(tripId);
if (paymentIntent.amount !== Math.round(trip.total_fare * 100)) {
  throw new Error('Amount mismatch');
}
```

---

## Real-time Features

### WebSocket Event Reference

| Event | Direction | Emitted By | Listened By | Data |
|-------|-----------|-----------|------------|------|
| `join` | Client → Server | Frontend | Backend | `{ userId, role }` |
| `ride:new` | Server → Client | Backend | Driver | `{ rideId, pickup, destination, fare }` |
| `ride:accepted` | Server → Client | Backend | Rider | `{ driver, eta }` |
| `driver:arrived` | Server → Client | Backend | Rider | `{ message }` |
| `trip:started` | Server → Client | Backend | Rider | `{ tripId, startTime }` |
| `trip:ended` | Server → Client | Backend | Rider | `{ trip, fare_breakdown }` |
| `driver:location` | Client → Server | Driver | Backend | `{ driverId, lat, lng }` |
| `driver:location:update` | Server → Client | Backend | Rider | `{ latitude, longitude }` |
| `payment:completed` | Server → Client | Backend | Driver | `{ amount, tripId }` |

### How WebSockets Scale

```
Current Architecture (Single Server):
┌────────────┐
│  Socket.IO │
│  Server    │
└────────────┘
      │
      ├─ Connection 1 (Rider)
      ├─ Connection 2 (Driver)
      └─ Connection 3 (Admin)

Future Architecture (Multiple Servers):
┌────────────┐  ┌────────────┐
│ Socket.IO  │  │ Socket.IO  │
│ Server 1   │  │ Server 2   │
└────────────┘  └────────────┘
      │              │
      └──────┬───────┘
             │
      ┌──────▼───────┐
      │ Redis Adapter│
      │ (Pub/Sub)    │
      └──────────────┘

// Implementation:
const redisAdapter = require('socket.io-redis');
io.adapter(redisAdapter({
  host: 'localhost',
  port: 6379
}));

// Now events work across all server instances
```

---

## Security & Authentication

### 1. **JWT Token Structure**

```javascript
// Token Payload:
{
  id: "user-uuid",           // User ID
  role: "RIDER" | "DRIVER",  // User role
  iat: 1634567890,           // Issued at
  exp: 1635172690            // Expires at (7 days)
}

// Token Header:
{
  alg: "HS256",              // Algorithm
  typ: "JWT"                 // Type
}

// Signature:
HMACSHA256(
  base64UrlEncode(header) + "." +
  base64UrlEncode(payload),
  JWT_SECRET
)
```

### 2. **Password Security**

```javascript
// Registration:
const bcrypt = require('bcrypt');
const salt = await bcrypt.genSalt(10);
const hashedPassword = await bcrypt.hash(password, salt);

// Why 10 rounds?
// - Secure enough (2^10 = 1024 iterations)
// - Fast enough (< 100ms)
// - Industry standard

// Login:
const isValid = await bcrypt.compare(
  inputPassword,
  user.password_hash
);
```

### 3. **Rate Limiting**

```javascript
// Prevent brute force attacks
const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 5,                     // 5 attempts
  message: 'Too many login attempts'
});

app.post('/auth/login', loginLimiter, authController.login);
```

### 4. **SQL Injection Prevention**

```javascript
// ❌ NEVER do this:
const query = `SELECT * FROM users WHERE email = '${email}'`;

// ✅ Always use parameterized queries:
const query = 'SELECT * FROM users WHERE email = $1';
const result = await pool.query(query, [email]);

// PostgreSQL automatically escapes parameters
```

---

## Database Schema

### Entity Relationship Diagram

```
┌─────────────┐
│    users    │
├─────────────┤
│ id (PK)     │──┐
│ email       │  │
│ password    │  │
│ role        │  │
│ created_at  │  │
└─────────────┘  │
                 │
        ┌────────┴────────┐
        │                 │
        │                 │
┌───────▼─────┐    ┌──────▼──────┐
│   drivers   │    │   riders    │
├─────────────┤    ├─────────────┤
│ id (PK)     │    │ id (PK)     │
│ user_id(FK) │    │ user_id(FK) │
│ status      │    │ phone       │
│ rating      │    └─────────────┘
│ is_verified │
└──────┬──────┘
       │
       │
┌──────▼───────────┐
│ driver_locations │
├──────────────────┤
│ id (PK)          │
│ driver_id (FK)   │
│ latitude         │
│ longitude        │
│ updated_at       │
└──────────────────┘

┌─────────────┐
│    rides    │
├─────────────┤
│ id (PK)     │──┐
│ rider_id(FK)│  │
│ driver_id   │  │
│ status      │  │
│ pickup_loc  │  │
│ dest_loc    │  │
│ created_at  │  │
└─────────────┘  │
                 │
        ┌────────┘
        │
┌───────▼─────┐
│    trips    │
├─────────────┤
│ id (PK)     │──┐
│ ride_id(FK) │  │
│ distance_km │  │
│ duration    │  │
│ total_fare  │  │
│ started_at  │  │
│ ended_at    │  │
└─────────────┘  │
                 │
        ┌────────┘
        │
┌───────▼─────┐
│  payments   │
├─────────────┤
│ id (PK)     │
│ trip_id(FK) │
│ amount      │
│ status      │
│ stripe_id   │
│ created_at  │
└─────────────┘
```

### Key Tables

#### users
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('RIDER', 'DRIVER', 'ADMIN')),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100),
  phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for fast lookups
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
```

#### rides
```sql
CREATE TABLE rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id UUID NOT NULL REFERENCES users(id),
  driver_id UUID REFERENCES drivers(driver_id),
  
  status VARCHAR(50) NOT NULL DEFAULT 'SEARCHING'
    CHECK (status IN (
      'SEARCHING',
      'DRIVER_ASSIGNED',
      'DRIVER_ARRIVED',
      'TRIP_STARTED',
      'COMPLETED',
      'CANCELLED'
    )),
  
  pickup_location JSONB NOT NULL,
  destination_location JSONB NOT NULL,
  estimated_fare DECIMAL(10,2),
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for common queries
CREATE INDEX idx_rides_rider ON rides(rider_id);
CREATE INDEX idx_rides_driver ON rides(driver_id);
CREATE INDEX idx_rides_status ON rides(status);
CREATE INDEX idx_rides_created ON rides(created_at DESC);
```

#### trips
```sql
CREATE TABLE trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID UNIQUE NOT NULL REFERENCES rides(id),
  
  distance_km DECIMAL(10,2),
  duration_minutes INTEGER,
  
  base_fare DECIMAL(10,2) NOT NULL DEFAULT 50.00,
  distance_fare DECIMAL(10,2),
  time_fare DECIMAL(10,2),
  surge_multiplier DECIMAL(3,2) DEFAULT 1.00,
  total_fare DECIMAL(10,2),
  
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  paused_at TIMESTAMP,
  resumed_at TIMESTAMP,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for finding trips by ride
CREATE INDEX idx_trips_ride ON trips(ride_id);
```

---

## Deployment & Scaling

### Production Architecture

```
                    ┌─────────────┐
                    │   Cloudflare│
                    │   (CDN/SSL) │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │ Load Balancer│
                    │   (Nginx)   │
                    └──────┬──────┘
                           │
         ┌─────────────────┼─────────────────┐
         │                 │                 │
    ┌────▼────┐      ┌────▼────┐      ┌────▼────┐
    │ Server 1│      │ Server 2│      │ Server 3│
    │ Node.js │      │ Node.js │      │ Node.js │
    └────┬────┘      └────┬────┘      └────┬────┘
         │                │                 │
         └────────────────┼─────────────────┘
                          │
         ┌────────────────┼────────────────┐
         │                │                │
    ┌────▼────┐     ┌────▼────┐     ┌────▼────┐
    │PostgreSQL│    │  Redis  │     │ Stripe  │
    │ Primary  │    │ Cluster │     │   API   │
    └────┬────┘     └─────────┘     └─────────┘
         │
    ┌────▼────┐
    │PostgreSQL│
    │ Replica  │
    └─────────┘
```

### Environment Variables

```bash
# Production .env
NODE_ENV=production
PORT=3000

# Database
DB_HOST=postgres.production.com
DB_PORT=5432
DB_NAME=ride_sharing_prod
DB_USER=app_user
DB_PASSWORD=strong_password_here
DB_POOL_SIZE=50

# Redis
REDIS_URL=redis://redis.production.com:6379
REDIS_PASSWORD=redis_password

# JWT
JWT_SECRET=very_long_random_string_256_bits
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Maps
MAPBOX_ACCESS_TOKEN=pk.ey...

# Monitoring
SENTRY_DSN=https://...
NEW_RELIC_LICENSE_KEY=...
```

### Scaling Strategies

#### 1. **Horizontal Scaling**
```bash
# Docker Compose scaling
docker-compose up --scale api=3

# Each instance handles portion of traffic
# Load balancer distributes requests
```

#### 2. **Database Optimization**
```sql
-- Add materialized views for analytics
CREATE MATERIALIZED VIEW driver_stats AS
SELECT 
  driver_id,
  COUNT(*) as total_rides,
  AVG(rating) as avg_rating,
  SUM(total_fare) as total_earnings
FROM rides
GROUP BY driver_id;

-- Refresh periodically
REFRESH MATERIALIZED VIEW driver_stats;
```

#### 3. **Caching Strategy**
```javascript
// Cache frequently accessed data
const getDriver = async (driverId) => {
  // Try cache first
  const cached = await redis.get(`driver:${driverId}`);
  if (cached) return JSON.parse(cached);
  
  // Cache miss, query database
  const driver = await driverRepository.findById(driverId);
  
  // Store in cache for 5 minutes
  await redis.setex(
    `driver:${driverId}`,
    300,
    JSON.stringify(driver)
  );
  
  return driver;
};
```

---

## Performance Optimizations

### 1. **Database Indexing**
```sql
-- Geospatial index for driver locations
CREATE INDEX idx_driver_locations_geom 
ON driver_locations 
USING GIST (
  ST_MakePoint(longitude, latitude)
);

-- Find nearby drivers efficiently
SELECT * FROM driver_locations
WHERE ST_DWithin(
  ST_MakePoint(longitude, latitude)::geography,
  ST_MakePoint($1, $2)::geography,
  10000  -- 10km radius
);
```

### 2. **Redis Pub/Sub for WebSockets**
```javascript
// Instead of polling, use Redis Pub/Sub
redis.subscribe('driver:location:updates');

redis.on('message', (channel, message) => {
  const { driverId, location } = JSON.parse(message);
  
  // Broadcast to relevant clients
  io.to(`driver:${driverId}:riders`).emit(
    'location:update',
    location
  );
});
```

### 3. **Query Optimization**
```javascript
// ❌ N+1 Query Problem
for (const ride of rides) {
  ride.driver = await getDriver(ride.driver_id);
}

// ✅ Batch Loading
const driverIds = rides.map(r => r.driver_id);
const drivers = await getDriversByIds(driverIds);
const driverMap = new Map(drivers.map(d => [d.id, d]));
rides.forEach(ride => {
  ride.driver = driverMap.get(ride.driver_id);
});
```

---

## Monitoring & Logging

### Application Logging
```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({
      filename: 'error.log',
      level: 'error'
    }),
    new winston.transports.File({
      filename: 'combined.log'
    })
  ]
});

// Usage
logger.info('Ride created', {
  rideId,
  riderId,
  pickupLocation
});

logger.error('Payment failed', {
  error: error.message,
  tripId,
  amount
});
```

### Metrics to Track
```javascript
// 1. Response Times
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration
    });
  });
  
  next();
});

// 2. Active Rides
const activeRides = await redis.get('metrics:active_rides');

// 3. Average Wait Time
const avgWaitTime = await calculateAverageWaitTime();

// 4. Driver Utilization
const onlineDrivers = await redis.scard('drivers:online');
const busyDrivers = await redis.scard('drivers:busy');
const utilization = (busyDrivers / onlineDrivers) * 100;
```

---

## Conclusion

This platform demonstrates a production-ready architecture for a real-time ride-sharing application with:

✅ **Scalable Backend** - Modular services, caching, and queue management  
✅ **Real-time Communication** - WebSocket integration for instant updates  
✅ **Secure Payments** - Stripe integration with webhook verification  
✅ **Smart Matching** - Intelligent algorithm for driver assignment  
✅ **Modern Frontend** - React with TypeScript for type safety  
✅ **Database Design** - Normalized schema with proper relationships  
✅ **Security** - JWT auth, rate limiting, SQL injection prevention  
✅ **Monitoring** - Comprehensive logging and metrics  

The system is designed to handle thousands of concurrent users, process payments securely, and provide a seamless experience for both riders and drivers.

---

**Version:** 1.0  
**Last Updated:** October 2025  
**Author:** Generated from Rider Platform Architecture

