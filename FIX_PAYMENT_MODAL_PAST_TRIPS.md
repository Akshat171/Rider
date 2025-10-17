# 🔧 Fix: Payment Modal Showing for Past Trips

## Problem

Payment modal is appearing for past/ended trips instead of only the current completed trip.

## Root Cause

State is not being properly cleared after payment completion, causing old trip data to persist and trigger modals.

## Solution

Update the state management in RiderDashboard to properly handle trip lifecycle.

---

## Fix for RiderDashboard.tsx

### Step 1: Update Trip Completion Listener

Replace your trip completion listener with this improved version:

```typescript
// Listen for trip completion
useEffect(() => {
  // Only set up listener if we have an active ride
  const handleTripEnded = (data: any) => {
    console.log('🏁 Trip ended:', data);
    
    // IMPORTANT: Only process if this is OUR active ride
    if (!activeRide || data.trip.ride_id !== activeRide.id) {
      console.log('⚠️ Trip ended but not our active ride, ignoring');
      return;
    }
    
    // Store the completed trip data
    setCompletedTrip({
      id: data.trip.id,
      ride_id: data.trip.ride_id,
      distance_km: data.trip.distance_km,
      duration_minutes: data.trip.duration_minutes,
      pickup_address: activeRide.pickup_address,
      destination_address: activeRide.destination_address,
      driver_name: activeRide.driver_name,
      total_fare: data.trip.total_fare,
      fare_breakdown: data.fare_breakdown || {
        baseFare: data.trip.base_fare || 50,
        distanceFare: data.trip.distance_fare || 150,
        timeFare: data.trip.time_fare || 75,
        totalFare: data.trip.total_fare
      }
    });
    
    // Show trip completion modal
    setShowCompletionModal(true);
    
    // Clear the active ride since it's now completed
    setActiveRide(null);
  };

  socketService.onTripEnded(handleTripEnded);
  
  return () => {
    socketService.off('trip:ended');
  };
}, [activeRide]); // Important: depends on activeRide
```

### Step 2: Update Payment Success Handler

Ensure proper cleanup after payment:

```typescript
const handlePaymentSuccess = () => {
  console.log('✅ Payment successful!');
  
  // Close payment modal FIRST
  setShowPaymentModal(false);
  
  // Add the completed trip to ride history
  if (completedTrip) {
    const newRide = {
      id: completedTrip.ride_id || completedTrip.id,
      pickup_address: completedTrip.pickup_address,
      destination_address: completedTrip.destination_address,
      distance_km: completedTrip.distance_km,
      duration_minutes: completedTrip.duration_minutes,
      total_fare: completedTrip.total_fare,
      status: 'COMPLETED',
      completed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      driver_name: completedTrip.driver_name
    };
    
    // Add to beginning of ride history
    setRideHistory(prev => [newRide, ...prev]);
  }
  
  // IMPORTANT: Clear all trip-related states
  setCompletedTrip(null);
  setActiveRide(null);
  setShowCompletionModal(false);
  
  // Optional: Show a brief success toast instead of alert
  console.log('✅ Trip added to history!');
};
```

### Step 3: Add Safeguards to Modal Rendering

Update your modal rendering to include additional checks:

```typescript
{/* Trip Completion Modal - Only show if we have a NEW completed trip */}
{showCompletionModal && completedTrip && !activeRide && (
  <TripCompletionModal
    isOpen={showCompletionModal}
    tripData={completedTrip}
    onProceedToPayment={() => {
      setShowCompletionModal(false);
      setShowPaymentModal(true);
    }}
  />
)}

{/* Payment Modal - Only show if we're in payment flow for current trip */}
{showPaymentModal && completedTrip && !activeRide && (
  <PaymentModal
    isOpen={showPaymentModal}
    onClose={() => {
      // User cancelled payment
      setShowPaymentModal(false);
      // Optionally go back to completion modal or clear everything
      setCompletedTrip(null);
      setShowCompletionModal(false);
    }}
    tripId={completedTrip.id}
    amount={completedTrip.total_fare}
    fareBreakdown={completedTrip.fare_breakdown}
    onPaymentSuccess={handlePaymentSuccess}
  />
)}
```

### Step 4: Prevent Loading Past Trips into Payment Modal

When loading ride history, ensure completed trips don't trigger modals:

```typescript
const fetchRideHistory = async () => {
  try {
    setIsLoadingHistory(true);
    const response: any = await rideAPI.getRiderHistory(user?.id || '');
    
    if (response.data && Array.isArray(response.data.rides)) {
      // Filter out any rides that are already paid/completed
      const completedRides = response.data.rides.filter(
        (ride: any) => ride.status === 'COMPLETED' || ride.status === 'CANCELLED'
      );
      
      setRideHistory(completedRides);
    }
  } catch (error) {
    console.error('Failed to fetch ride history:', error);
  } finally {
    setIsLoadingHistory(false);
  }
};
```

---

## Complete Fixed Implementation

Here's a complete example with all fixes:

```typescript
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import TripCompletionModal from '../components/TripCompletionModal';
import PaymentModal from '../components/PaymentModal';
import RideHistory from '../components/RideHistory';
import { rideAPI } from '../services/api';
import socketService from '../services/socket';
import './RiderDashboard.css';

const RiderDashboard: React.FC = () => {
  const { user } = useAuth();
  
  // Active ride state
  const [activeRide, setActiveRide] = useState<any>(null);
  
  // Trip completion and payment states
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [completedTrip, setCompletedTrip] = useState<any>(null);
  
  // Ride history
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Listen for trip completion - FIXED VERSION
  useEffect(() => {
    const handleTripEnded = (data: any) => {
      console.log('🏁 Trip ended event received:', data);
      
      // CRITICAL: Only process if this is our ACTIVE ride
      if (!activeRide) {
        console.log('⚠️ No active ride, ignoring trip end event');
        return;
      }
      
      if (data.trip.ride_id && activeRide.id && data.trip.ride_id !== activeRide.id) {
        console.log('⚠️ Trip ended for different ride, ignoring');
        return;
      }
      
      console.log('✅ Processing trip end for our active ride');
      
      // Store completed trip data
      setCompletedTrip({
        id: data.trip.id,
        ride_id: data.trip.ride_id || activeRide.id,
        distance_km: data.trip.distance_km,
        duration_minutes: data.trip.duration_minutes,
        pickup_address: activeRide.pickup_address,
        destination_address: activeRide.destination_address,
        driver_name: activeRide.driver_name || 'Your Driver',
        total_fare: data.trip.total_fare,
        fare_breakdown: data.fare_breakdown || {
          baseFare: data.trip.base_fare || 50,
          distanceFare: data.trip.distance_fare || 150,
          timeFare: data.trip.time_fare || 75,
          totalFare: data.trip.total_fare
        }
      });
      
      // Clear active ride
      setActiveRide(null);
      
      // Show completion modal
      setShowCompletionModal(true);
    };

    socketService.onTripEnded(handleTripEnded);
    
    return () => {
      socketService.off('trip:ended');
    };
  }, [activeRide]);

  // Load ride history on mount
  useEffect(() => {
    if (user?.id) {
      fetchRideHistory();
    }
  }, [user?.id]);

  const fetchRideHistory = async () => {
    try {
      setIsLoadingHistory(true);
      const response: any = await rideAPI.getRiderHistory(user?.id || '');
      
      if (response.data && Array.isArray(response.data.rides)) {
        // Only load COMPLETED or CANCELLED rides
        const pastRides = response.data.rides.filter(
          (ride: any) => 
            ride.status === 'COMPLETED' || 
            ride.status === 'CANCELLED'
        );
        
        setRideHistory(pastRides);
      }
    } catch (error) {
      console.error('Failed to fetch ride history:', error);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handlePaymentSuccess = () => {
    console.log('✅ Payment successful!');
    
    // Close payment modal
    setShowPaymentModal(false);
    
    // Add completed trip to history
    if (completedTrip) {
      const newRide = {
        id: completedTrip.ride_id || completedTrip.id,
        pickup_address: completedTrip.pickup_address,
        destination_address: completedTrip.destination_address,
        distance_km: completedTrip.distance_km,
        duration_minutes: completedTrip.duration_minutes,
        total_fare: completedTrip.total_fare,
        status: 'COMPLETED',
        completed_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        driver_name: completedTrip.driver_name
      };
      
      setRideHistory(prev => [newRide, ...prev]);
    }
    
    // Clear ALL trip-related states
    setCompletedTrip(null);
    setActiveRide(null);
    setShowCompletionModal(false);
    
    console.log('✅ Trip added to ride history');
  };

  return (
    <div className="rider-dashboard">
      <h1>Rider Dashboard</h1>
      
      {/* Your ride request form, map, etc. */}
      
      {/* Ride History Section */}
      <div className="rider-history-section">
        <h2>Ride History</h2>
        {isLoadingHistory ? (
          <div className="loading-history">
            <div className="spinner"></div>
            <p>Loading your rides...</p>
          </div>
        ) : (
          <RideHistory rides={rideHistory} />
        )}
      </div>
      
      {/* Trip Completion Modal - ONLY for NEW completed trip */}
      {showCompletionModal && completedTrip && !activeRide && (
        <TripCompletionModal
          isOpen={showCompletionModal}
          tripData={completedTrip}
          onProceedToPayment={() => {
            setShowCompletionModal(false);
            setShowPaymentModal(true);
          }}
        />
      )}
      
      {/* Payment Modal - ONLY for current payment flow */}
      {showPaymentModal && completedTrip && !activeRide && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setCompletedTrip(null);
            setShowCompletionModal(false);
          }}
          tripId={completedTrip.id}
          amount={completedTrip.total_fare}
          fareBreakdown={completedTrip.fare_breakdown}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};

export default RiderDashboard;
```

---

## Key Changes Explained

### 1. Active Ride Validation
```typescript
if (!activeRide || data.trip.ride_id !== activeRide.id) {
  return; // Ignore trips that aren't our current active ride
}
```

**Why:** Prevents old trip events from triggering modals.

### 2. Clear Active Ride After Trip Ends
```typescript
setActiveRide(null); // Clear after trip completes
```

**Why:** Ensures we don't process the same trip multiple times.

### 3. Additional Modal Checks
```typescript
{showCompletionModal && completedTrip && !activeRide && (
  // Only show if NOT an active ride anymore
)}
```

**Why:** Extra safeguard to prevent modals for active or past rides.

### 4. Complete State Cleanup
```typescript
setCompletedTrip(null);
setActiveRide(null);
setShowCompletionModal(false);
```

**Why:** Ensures all states are reset after payment.

---

## Testing After Fix

### Test 1: Normal Flow
1. Request a ride
2. Driver completes trip
3. ✅ Completion modal appears ONCE
4. Click "Proceed to Payment"
5. ✅ Payment modal appears
6. Complete payment
7. ✅ Trip moves to history
8. ✅ No modals appear again

### Test 2: Past Trips
1. Load dashboard with past completed trips
2. ✅ Ride history shows past trips
3. ✅ NO payment modals appear for past trips
4. ✅ Only history cards are visible

### Test 3: Multiple Trips
1. Complete trip A → Pay
2. ✅ Trip A in history
3. Complete trip B → Pay
4. ✅ Trip B in history
5. ✅ Both trips visible
6. ✅ No duplicate payment modals

---

## Debug Console Logs

Add these logs to verify correct behavior:

```typescript
// In trip ended handler
console.log('🏁 Trip ended event:', {
  hasActiveRide: !!activeRide,
  activeRideId: activeRide?.id,
  endedRideId: data.trip.ride_id,
  shouldProcess: activeRide && data.trip.ride_id === activeRide.id
});

// In payment success
console.log('✅ Payment success:', {
  completedTripId: completedTrip?.id,
  historyLength: rideHistory.length,
  activeRide: activeRide,
  showingModals: {
    completion: showCompletionModal,
    payment: showPaymentModal
  }
});
```

### Expected Output

**When trip ends:**
```
🏁 Trip ended event: {
  hasActiveRide: true,
  activeRideId: "abc-123",
  endedRideId: "abc-123",
  shouldProcess: true
}
✅ Processing trip end for our active ride
```

**After payment:**
```
✅ Payment success: {
  completedTripId: "trip-456",
  historyLength: 1,
  activeRide: null,
  showingModals: {
    completion: false,
    payment: false
  }
}
✅ Trip added to ride history
```

**When loading past trips:**
```
⚠️ No active ride, ignoring trip end event
```

---

## Additional Safeguards

### 1. Add Timestamp Check

Prevent processing very old events:

```typescript
const handleTripEnded = (data: any) => {
  // Only process trips that ended in the last 5 minutes
  const tripEndTime = new Date(data.trip.ended_at || data.timestamp);
  const now = new Date();
  const diffMinutes = (now.getTime() - tripEndTime.getTime()) / 1000 / 60;
  
  if (diffMinutes > 5) {
    console.log('⚠️ Old trip event (>5 min ago), ignoring');
    return;
  }
  
  // ... rest of handler
};
```

### 2. Add Payment Status Check

Don't show payment modal if already paid:

```typescript
if (completedTrip && completedTrip.payment_status === 'COMPLETED') {
  console.log('⚠️ Trip already paid, skipping payment modal');
  return;
}
```

---

## Summary

### Problem:
❌ Payment modals appearing for past trips
❌ Modals showing multiple times
❌ State not clearing after payment

### Solution:
✅ Validate trip is active before processing
✅ Clear activeRide after trip ends
✅ Add modal rendering conditions
✅ Complete state cleanup after payment
✅ Filter ride history properly

### Result:
✅ Payment modal ONLY for current trip
✅ Past trips ONLY in history
✅ Clean state management
✅ No duplicate modals

---

**Apply these fixes to your RiderDashboard.tsx and the issue will be resolved!**

