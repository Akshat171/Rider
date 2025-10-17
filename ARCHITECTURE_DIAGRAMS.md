# 📊 Architecture Diagrams & Visual Documentation

## System Component Interactions

### Complete Request-Response Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         RIDER REQUESTS A RIDE                            │
└─────────────────────────────────────────────────────────────────────────┘

Step 1: Rider Inputs Destination
┌──────────────────┐
│ React Frontend   │
│ RiderDashboard   │
│                  │
│ User enters:     │
│ • Pickup: Home   │
│ • Dest: Airport  │
│                  │
│ [Request Ride]   │
└────────┬─────────┘
         │
         │ POST /v1/rides
         │ {
         │   pickup_location: {...},
         │   destination_location: {...}
         │ }
         │
         ▼
┌──────────────────────────────────┐
│ Express Server                    │
│ Port 3000                         │
│                                   │
│ 1. Rate Limiter ✓                │
│ 2. JWT Auth ✓                    │
│ 3. Validation ✓                  │
│ 4. Route Handler                 │
└────────┬─────────────────────────┘
         │
         │ Controller Layer
         ▼
┌──────────────────────────────────┐
│ rideController.createRide()      │
│                                   │
│ • Validate input data            │
│ • Extract rider info from JWT    │
│ • Call service layer             │
└────────┬─────────────────────────┘
         │
         │ Service Layer
         ▼
┌──────────────────────────────────┐
│ rideService.createRide()         │
│                                   │
│ 1. Calculate distance via Maps   │
│ 2. Estimate fare                 │
│ 3. Save to database              │
│ 4. Find available drivers        │
└────────┬─────────────────────────┘
         │
         ├──────────────┬──────────────────┐
         │              │                  │
         ▼              ▼                  ▼
┌────────────┐  ┌─────────────┐  ┌──────────────────┐
│ PostgreSQL │  │ Geocoding   │  │ Matching Service │
│            │  │ Service     │  │                  │
│ INSERT ride│  │ Calculate   │  │ Find best driver │
│ status:    │  │ distance &  │  │                  │
│ SEARCHING  │  │ route       │  │ Query drivers:   │
│            │  │             │  │ • Status=ONLINE  │
│ RETURN id  │  │ RETURN      │  │ • Distance < 10km│
└────────────┘  │ 15.2 km     │  │ • Rating > 4.0   │
                └─────────────┘  │                  │
                                  │ Rank by:         │
                                  │ • Distance       │
                                  │ • Rating         │
                                  │ • Accept rate    │
                                  └────────┬─────────┘
                                           │
                                           │ Top 5 drivers
                                           ▼
                                  ┌─────────────────┐
                                  │ Offer Queue     │
                                  │ (Bull/Redis)    │
                                  │                 │
                                  │ Job: Offer ride │
                                  │ to Driver #1    │
                                  │                 │
                                  │ Timeout: 15s    │
                                  │ If no response, │
                                  │ try Driver #2   │
                                  └────────┬────────┘
                                           │
                                           │ Process job
                                           ▼
                                  ┌─────────────────┐
                                  │ Socket Handler  │
                                  │                 │
                                  │ io.to(driver1)  │
                                  │   .emit(        │
                                  │     'ride:new'  │
                                  │   )             │
                                  └────────┬────────┘
                                           │
                                           │ WebSocket
                                           ▼
                                  ┌─────────────────────┐
                                  │ Driver Dashboard    │
                                  │                     │
                                  │ 🔔 New Ride!       │
                                  │ Pickup: Home       │
                                  │ Dest: Airport      │
                                  │ Fare: ₹456         │
                                  │                     │
                                  │ [Accept] [Decline] │
                                  └─────────────────────┘
```

---

## Database Transaction Flow

### Creating a Ride with Driver Assignment

```sql
-- Step 1: Start Transaction
BEGIN;

-- Step 2: Insert Ride
INSERT INTO rides (
  id,
  rider_id,
  pickup_location,
  destination_location,
  status,
  estimated_fare
) VALUES (
  gen_random_uuid(),
  '123e4567-e89b-12d3-a456-426614174000',
  '{"latitude": 28.6139, "longitude": 77.2090, "address": "Connaught Place"}',
  '{"latitude": 28.5562, "longitude": 77.1000, "address": "IGI Airport"}',
  'SEARCHING',
  456.00
) RETURNING id;

-- Step 3: Log Ride Event
INSERT INTO ride_events (
  ride_id,
  event_type,
  event_data
) VALUES (
  '<ride_id>',
  'RIDE_CREATED',
  '{"rider_id": "...","estimated_fare": 456}'
);

-- Step 4: Check Driver Availability
SELECT 
  d.driver_id,
  d.user_id,
  u.first_name,
  d.status,
  d.rating,
  dl.latitude,
  dl.longitude,
  ST_Distance(
    ST_MakePoint(dl.longitude, dl.latitude)::geography,
    ST_MakePoint(77.2090, 28.6139)::geography
  ) as distance_meters
FROM drivers d
JOIN users u ON d.user_id = u.id
JOIN driver_locations dl ON d.driver_id = dl.driver_id
WHERE 
  d.status = 'ONLINE'
  AND d.is_verified = true
  AND ST_DWithin(
    ST_MakePoint(dl.longitude, dl.latitude)::geography,
    ST_MakePoint(77.2090, 28.6139)::geography,
    10000  -- Within 10km
  )
ORDER BY distance_meters ASC
LIMIT 10;

-- Step 5: Commit Transaction
COMMIT;

-- Step 6: Redis Operations (Outside transaction)
-- Store driver locations in Redis
GEOADD drivers:locations 77.2100 28.6150 driver_1
GEOADD drivers:locations 77.2200 28.6160 driver_2

-- Add to offer queue
LPUSH ride:offers:queue <ride_id>:<driver_1_id>
EXPIRE ride:offers:queue:<ride_id> 300  -- 5 min expiry
```

---

## WebSocket Communication Flow

### Real-time Driver Location Updates

```
┌─────────────────────────────────────────────────────────────────┐
│                    LOCATION UPDATE CYCLE                         │
└─────────────────────────────────────────────────────────────────┘

Driver's Browser:
    │
    ├─> navigator.geolocation.watchPosition()
    │   Fires every 3 seconds
    │
    └─> Callback: (position) => {
          const { latitude, longitude } = position.coords;
          
          socketService.emit('driver:location', {
            driverId: '123',
            latitude: 28.6139,
            longitude: 77.2090,
            speed: 45,  // km/h
            heading: 180  // degrees
          });
        }

    ──────────────────[ WebSocket ]──────────────────>

Backend Socket Handler:
    │
    ├─> socket.on('driver:location', async (data) => {
    │     
    │     // 1. Validate driver exists
    │     const driver = await getDriver(data.driverId);
    │     if (!driver) return error;
    │     
    │     // 2. Update Redis (fast writes)
    │     await redis.hmset(`driver:location:${driverId}`, {
    │       latitude: data.latitude,
    │       longitude: data.longitude,
    │       speed: data.speed,
    │       heading: data.heading,
    │       timestamp: Date.now()
    │     });
    │     
    │     // 3. Set expiry (auto-cleanup if driver goes offline)
    │     await redis.expire(`driver:location:${driverId}`, 60);
    │     
    │     // 4. Update geospatial index
    │     await redis.geoadd(
    │       'drivers:locations:geo',
    │       data.longitude,
    │       data.latitude,
    │       driverId
    │     );
    │     
    │     // 5. Find active ride for this driver
    │     const activeRide = await redis.get(
    │       `driver:active_ride:${driverId}`
    │     );
    │     
    │     if (activeRide) {
    │       const ride = JSON.parse(activeRide);
    │       
    │       // 6. Calculate ETA
    │       const eta = calculateETA(
    │         { lat: data.latitude, lng: data.longitude },
    │         ride.pickup_location,
    │         data.speed
    │       );
    │       
    │       // 7. Broadcast to rider
    │       io.to(`user:${ride.rider_id}`).emit(
    │         'driver:location:update',
    │         {
    │           latitude: data.latitude,
    │           longitude: data.longitude,
    │           speed: data.speed,
    │           heading: data.heading,
    │           eta: eta,  // e.g., "5 min"
    │           distance: calculateDistance()  // e.g., "2.3 km"
    │         }
    │       );
    │     }
    │   });
    │
    └─> Every 5 seconds, bulk update PostgreSQL:
        UPDATE driver_locations
        SET 
          latitude = $1,
          longitude = $2,
          updated_at = NOW()
        WHERE driver_id = $3;

    <──────────────────[ WebSocket ]──────────────────

Rider's Browser:
    │
    ├─> socket.on('driver:location:update', (data) => {
    │     
    │     // Update map marker position
    │     setDriverLocation({
    │       lat: data.latitude,
    │       lng: data.longitude
    │     });
    │     
    │     // Update ETA display
    │     setEta(data.eta);
    │     
    │     // Animate car icon
    │     animateMarker(data.heading);
    │     
    │     // Show route line
    │     updateRouteLine([
    │       driverLocation,
    │       pickupLocation
    │     ]);
    │   });
    │
    └─> UI updates in real-time!
```

---

## State Management Flow

### Frontend State Transitions

```
┌─────────────────────────────────────────────────────────────────┐
│                 RIDER DASHBOARD STATE MACHINE                    │
└─────────────────────────────────────────────────────────────────┘

Initial State:
    idle
    ├─ pickup: null
    ├─ destination: null
    ├─ activeRide: null
    └─ rideHistory: []

User Action: Enter Pickup & Destination
    │
    ▼
State: location_selected
    ├─ pickup: "Connaught Place"
    ├─ destination: "IGI Airport"
    ├─ estimatedFare: ₹456
    └─ [Request Ride] button enabled

User Action: Click "Request Ride"
    │
    ├─> API Call: POST /v1/rides
    │
    ▼
State: searching_driver
    ├─ activeRide: {
    │    id: "ride-123",
    │    status: "SEARCHING",
    │    pickup: {...},
    │    destination: {...}
    │  }
    ├─ loading: true
    └─ UI: "Finding a driver..."

WebSocket Event: ride:accepted
    │
    ▼
State: driver_assigned
    ├─ activeRide: {
    │    ...prev,
    │    status: "DRIVER_ASSIGNED",
    │    driver: {
    │      name: "Rajesh Kumar",
    │      rating: 4.8,
    │      vehicle: "DL 1C 1234",
    │      photo: "url"
    │    },
    │    eta: "5 min"
    │  }
    └─ UI: "Driver on the way"

WebSocket Event: driver:arrived
    │
    ▼
State: driver_arrived
    ├─ activeRide.status = "DRIVER_ARRIVED"
    └─ UI: "Driver has arrived"

WebSocket Event: trip:started
    │
    ▼
State: trip_in_progress
    ├─ activeRide.status = "TRIP_STARTED"
    ├─ activeTrip: {
    │    id: "trip-456",
    │    startedAt: "2025-10-16T10:30:00Z"
    │  }
    └─ UI: "Trip in progress"

WebSocket Event: trip:ended
    │
    ├─> completedTrip = {
    │     ...tripData,
    │     fareBreakdown: {...}
    │   }
    │
    ▼
State: trip_completed
    ├─ showCompletionModal: true
    ├─ completedTrip: {...}
    ├─ activeRide: null
    └─ UI: Trip Completion Modal

User Action: "Proceed to Payment"
    │
    ▼
State: payment_pending
    ├─ showPaymentModal: true
    ├─ showCompletionModal: false
    └─ UI: Payment Modal

Payment Success
    │
    ├─> rideHistory = [completedTrip, ...prev]
    │
    ▼
State: idle (back to initial)
    ├─ showPaymentModal: false
    ├─ completedTrip: null
    ├─ rideHistory: [new trip, ...]
    └─ UI: Ready for next ride
```

---

## Payment Processing Flow

### Stripe Integration Sequence

```
┌─────────────────────────────────────────────────────────────────┐
│              COMPLETE PAYMENT PROCESSING FLOW                    │
└─────────────────────────────────────────────────────────────────┘

1. Trip Ends
   Backend: tripService.endTrip()
   │
   ├─> Calculate fare:
   │   • Base: ₹50
   │   • Distance (15.2 km × ₹10): ₹152
   │   • Time (28 min × ₹2): ₹56
   │   • Surge (1.2x): +₹52
   │   ────────────────────────
   │   • Total: ₹310
   │
   ├─> Update trip in DB
   │
   └─> Emit 'trip:ended' to rider
       {
         trip: {...},
         fare_breakdown: {...}
       }

2. Rider Sees Completion Modal
   Frontend: RiderDashboard.tsx
   │
   └─> TripCompletionModal
       ├─ Trip summary
       ├─ Fare breakdown
       └─ [Proceed to Payment] button

3. User Clicks "Proceed to Payment"
   Frontend: PaymentModal.tsx
   │
   ├─> useEffect() fires
   │
   └─> fetchPaymentIntent()
       │
       ├─> POST /v1/payments/create-intent
       │   {
       │     trip_id: "trip-456",
       │     rider_id: "user-123"
       │   }
       │
       └─> Backend: paymentController.createPaymentIntent()

4. Backend Creates Stripe Payment Intent
   Backend: paymentService.createPaymentIntent()
   │
   ├─> Get trip from database
   │
   ├─> Call Stripe API:
   │   stripe.paymentIntents.create({
   │     amount: 31000,  // ₹310 × 100
   │     currency: 'inr',
   │     metadata: {
   │       trip_id: "trip-456",
   │       rider_id: "user-123",
   │       driver_id: "driver-789"
   │     },
   │     automatic_payment_methods: {
   │       enabled: true
   │     }
   │   })
   │
   ├─> Stripe returns:
   │   {
   │     id: "pi_1234567890",
   │     client_secret: "pi_123_secret_456",
   │     amount: 31000,
   │     status: "requires_payment_method"
   │   }
   │
   ├─> Save payment to database:
   │   INSERT INTO payments (
   │     trip_id,
   │     rider_id,
   │     amount,
   │     stripe_payment_intent_id,
   │     status
   │   ) VALUES (
   │     'trip-456',
   │     'user-123',
   │     310.00,
   │     'pi_1234567890',
   │     'PENDING'
   │   )
   │
   └─> Return to frontend:
       {
         success: true,
         data: {
           client_secret: "pi_123_secret_456",
           amount: 310
         }
       }

5. Frontend Loads Stripe Elements
   Frontend: PaymentModal.tsx
   │
   ├─> setClientSecret(data.client_secret)
   │
   ├─> Stripe Elements initialize:
   │   <Elements stripe={stripePromise}>
   │     <CardElement />
   │   </Elements>
   │
   └─> User sees payment form:
       ┌─────────────────────────┐
       │ Card Number             │
       │ 4242 4242 4242 4242    │
       ├─────────────────────────┤
       │ Expiry      CVC         │
       │ 12/25       123         │
       ├─────────────────────────┤
       │ [ Pay ₹310 ]           │
       └─────────────────────────┘

6. User Enters Card & Clicks "Pay"
   Frontend: handlePayment()
   │
   ├─> Get card element
   │
   └─> stripe.confirmCardPayment(
         clientSecret,
         {
           payment_method: {
             card: cardElement,
             billing_details: {
               name: user.name,
               email: user.email
             }
           }
         }
       )

7. Stripe Processes Payment
   Stripe Backend:
   │
   ├─> Validates card
   ├─> Checks funds
   ├─> Processes transaction
   ├─> Updates payment intent status
   │
   └─> Sends webhook to your backend:
       POST /v1/payments/webhook
       Event: payment_intent.succeeded
       {
         type: "payment_intent.succeeded",
         data: {
           object: {
             id: "pi_1234567890",
             amount: 31000,
             status: "succeeded",
             metadata: {
               trip_id: "trip-456",
               rider_id: "user-123",
               driver_id: "driver-789"
             }
           }
         }
       }

8. Backend Processes Webhook
   Backend: paymentController.handleWebhook()
   │
   ├─> Verify Stripe signature:
   │   stripe.webhooks.constructEvent(
   │     rawBody,
   │     signature,
   │     webhookSecret
   │   )
   │
   ├─> If valid, process event:
   │   paymentService.handleWebhook(event)
   │
   └─> Update database:
       BEGIN TRANSACTION;
       
       -- Update payment status
       UPDATE payments
       SET 
         status = 'COMPLETED',
         completed_at = NOW(),
         stripe_charge_id = 'ch_...'
       WHERE stripe_payment_intent_id = 'pi_1234567890';
       
       -- Update trip status
       UPDATE trips
       SET payment_status = 'PAID'
       WHERE id = 'trip-456';
       
       -- Record driver earnings
       INSERT INTO driver_earnings (
         driver_id,
         trip_id,
         amount,
         platform_fee,
         net_amount
       ) VALUES (
         'driver-789',
         'trip-456',
         310.00,
         31.00,  -- 10% platform fee
         279.00  -- Driver gets ₹279
       );
       
       COMMIT;

9. Notify Driver via WebSocket
   Backend: socketHandler.notifyPaymentCompletedToDriver()
   │
   └─> io.to(`user:driver-789`).emit(
         'payment:completed',
         {
           amount: 279.00,
           tripId: 'trip-456',
           platformFee: 31.00
         }
       )

10. Frontend Completes Payment Flow
    Frontend: Both dashboards update
    │
    ├─> Rider:
    │   ├─> onPaymentSuccess() fires
    │   ├─> Close payment modal
    │   ├─> Add trip to history:
    │   │   setRideHistory([completedTrip, ...prev])
    │   └─> Show success message
    │
    └─> Driver:
        ├─> socket.on('payment:completed')
        ├─> Show notification:
        │   "Payment received: ₹279"
        ├─> Update earnings display
        └─> Set status back to ONLINE

PAYMENT COMPLETE! 🎉
```

---

## Error Handling Flow

### How Errors are Caught and Handled

```
User Request
    │
    ▼
┌─────────────────────────┐
│ Route Handler           │
│ (wrapped in asyncHandler)
└────────┬────────────────┘
         │
         ├─> try {
         │     await service.doSomething();
         │   } catch (error) {
         │     // asyncHandler catches this
         │   }
         │
         ▼
Error Thrown
    │
    ├─> Known Error (AppError):
    │   throw new AppError(
    │     'Driver not found',
    │     404
    │   );
    │
    └─> Unknown Error:
        throw new Error(
          'Database connection failed'
        );
         │
         ▼
┌─────────────────────────┐
│ Error Middleware        │
│ (errorHandler)          │
├─────────────────────────┤
│ if (err instanceof      │
│     AppError) {         │
│   // Known error        │
│   return res.status(    │
│     err.statusCode      │
│   ).json({              │
│     success: false,     │
│     error: {            │
│       message: err.msg, │
│       statusCode: ...   │
│     }                   │
│   });                   │
│ }                       │
│                         │
│ // Unknown error        │
│ logger.error(err);      │
│ return res.status(500)  │
│   .json({               │
│     success: false,     │
│     error: {            │
│       message: 'Server  │
│         error',         │
│       ...               │
│     }                   │
│   });                   │
└────────┬────────────────┘
         │
         ▼
Response to Client
    {
      success: false,
      error: {
        message: "Driver not found",
        statusCode: 404,
        timestamp: "2025-10-16T..."
      }
    }
         │
         ▼
Frontend Error Handling
    │
    ├─> Axios Interceptor catches:
    │   axios.interceptors.response.use(
    │     (response) => response,
    │     (error) => {
    │       if (error.response.status === 401) {
    │         // Redirect to login
    │       } else {
    │         // Show error toast
    │       }
    │     }
    │   )
    │
    └─> Component catches:
        try {
          await api.createRide(...);
        } catch (error) {
          setError(
            error.response.data.error.message
          );
          // Show error in UI
        }
```

---

## Caching Strategy

### Multi-Level Caching

```
┌─────────────────────────────────────────────────────────┐
│                    CACHING LAYERS                        │
└─────────────────────────────────────────────────────────┘

Request: Get Driver Profile
    │
    ▼
Layer 1: Application Memory (In-Process)
    │
    ├─> const cache = new Map();
    │   const cached = cache.get(`driver:${id}`);
    │   if (cached && !isExpired(cached)) {
    │     return cached.data;  // ⚡ Fastest (< 1ms)
    │   }
    │
    └─> Cache miss, continue...
    │
    ▼
Layer 2: Redis (Distributed)
    │
    ├─> const cached = await redis.get(`driver:${id}`);
    │   if (cached) {
    │     const data = JSON.parse(cached);
    │     // Store in L1 cache
    │     cache.set(`driver:${id}`, {
    │       data,
    │       expiresAt: Date.now() + 60000
    │     });
    │     return data;  // ⚡ Fast (< 5ms)
    │   }
    │
    └─> Cache miss, continue...
    │
    ▼
Layer 3: Database (PostgreSQL)
    │
    ├─> const driver = await db.query(
    │     'SELECT * FROM drivers WHERE id = $1',
    │     [id]
    │   );
    │   
    │   // Store in L2 cache (Redis)
    │   await redis.setex(
    │     `driver:${id}`,
    │     300,  // 5 min TTL
    │     JSON.stringify(driver)
    │   );
    │   
    │   // Store in L1 cache (Memory)
    │   cache.set(`driver:${id}`, {
    │     data: driver,
    │     expiresAt: Date.now() + 60000
    │   });
    │   
    │   return driver;  // Slower (~ 10-50ms)
    │
    └─> Complete!

Cache Invalidation:
    │
    ├─> When driver updates profile:
    │   
    │   await db.query('UPDATE drivers...');
    │   
    │   // Clear L2 cache
    │   await redis.del(`driver:${id}`);
    │   
    │   // Clear L1 cache
    │   cache.delete(`driver:${id}`);
    │   
    │   // Optionally pre-warm cache
    │   const fresh = await getDriver(id);
    │
    └─> Cache is now fresh!
```

---

This documentation provides visual representations of how your platform works internally. Each diagram shows the actual code flow and data movement through the system!

