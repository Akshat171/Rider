import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Map from '../components/Map';
import Card from '../components/Card';
import Button from '../components/Button';
import { driverAPI, tripAPI } from '../services/api';
import socketService from '../services/socket';
import { Ride, Location } from '../types';
import './DriverDashboard.css';

const DriverDashboard: React.FC = () => {
  const { user, driver } = useAuth();
  // IMPORTANT: Use driver.driver_id (the actual driver table ID), not user.id
  const driverId = driver?.driver_id || '';
  
  console.log('🚕 Driver Dashboard initialized:', {
    userId: user?.id,
    driverId: driver?.driver_id,
    driverName: `${user?.first_name} ${user?.last_name}`
  });
  const [isOnline, setIsOnline] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [locationError, setLocationError] = useState<string>('');
  const [incomingRide, setIncomingRide] = useState<Ride | null>(null);
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [totalEarnings, setTotalEarnings] = useState(2450);
  const [tripsToday, setTripsToday] = useState(8);

  // Get driver's real location on mount
  useEffect(() => {
    if (!driverId) return;

    console.log('🌍 Requesting driver location...');

    if (navigator.geolocation) {
      // Get initial location
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          console.log('📍 Initial location obtained:', location);
          setCurrentLocation(location);
          setLocationError('');
        },
        (error) => {
          console.error('❌ Geolocation error:', error);
          setLocationError('Unable to get location. Using default location.');
          // Fallback to Delhi
          setCurrentLocation({ latitude: 28.6139, longitude: 77.2090 });
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );

      // Watch location for continuous updates
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          console.log('📍 Location updated:', location);
          setCurrentLocation(location);
        },
        (error) => {
          console.error('❌ Watch position error:', error);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        }
      );

      return () => {
        navigator.geolocation.clearWatch(watchId);
      };
    } else {
      setLocationError('Geolocation not supported by browser.');
      setCurrentLocation({ latitude: 28.6139, longitude: 77.2090 });
    }
  }, [driverId]);

  // Handle online/offline status and socket connection
  useEffect(() => {
    if (!driverId) return;

    if (isOnline) {
      console.log('🟢 Driver going ONLINE', {
        driverId,
        user_id: user?.id,
        driver_id: driver?.driver_id
      });

      // Connect to socket when driver goes online
      // ✅ FIX: Use user.id for WebSocket (not driver_id)
      if (!user?.id) {
        console.error('❌ Cannot connect socket: user.id is missing');
        return;
      }
      
      console.log('🔌 Initiating socket connection for driver:', {
        userId: user.id,
        driverId: driver?.driver_id,
        name: `${user.first_name} ${user.last_name}`
      });
      
      socketService.connect(user.id, 'driver');
      
      // Add a delay to ensure connection is established
      setTimeout(() => {
        console.log('✅ Socket connection should be established, setting up listeners...');
      }, 1000);

      // Send immediate location update (if location is available)
      if (currentLocation) {
        sendLocationUpdate();
      }

      // Start sending location updates every 5 seconds
      const locationInterval = setInterval(() => {
        sendLocationUpdate();
      }, 5000);

      // Listen for ride requests
      socketService.onRideRequested((data: any) => {
        console.log('🔔 Ride requested:', data);
        setIncomingRide(data.ride);
      });

      // Listen for trip started
      socketService.onTripStarted((data: any) => {
        console.log('🚗 Trip started:', data);
        setActiveRide((prev: Ride | null) => {
          if (!prev) return prev;
          return { ...prev, status: 'TRIP_STARTED' };
        });
      });

      return () => {
        console.log('🔴 Driver going OFFLINE - cleanup');
        clearInterval(locationInterval);
        socketService.disconnect();
      };
    }
  }, [isOnline, driverId]);

  // Safety check
  if (!user) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <h2>Loading user profile...</h2>
        <p>Please wait...</p>
      </div>
    );
  }

  if (!driver || !driverId) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <h2>❌ Driver Profile Not Found</h2>
        <p>You are not registered as a driver.</p>
        <p>Current User: {user.first_name} {user.last_name}</p>
        <p>Role: {user.role}</p>
        <p style={{ marginTop: '20px', color: '#dc3545' }}>
          Please register as a driver to access this dashboard.
        </p>
      </div>
    );
  }

  // Loading location
  if (!currentLocation) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <h2>📍 Getting your location...</h2>
        <p>Please allow location access to continue</p>
        {locationError && <p style={{ color: 'red' }}>{locationError}</p>}
      </div>
    );
  }

  const sendLocationUpdate = async () => {
    if (!currentLocation) {
      console.warn('⚠️  No location available, skipping update');
      return;
    }

    try {
      console.log('📍 Sending location update:', {
        driverId,
        location: currentLocation
      });

      const response = await driverAPI.updateLocation(driverId, {
        location: currentLocation,
        speed: 30,
        heading: 90,
        accuracy: 10,
        request_id: `loc-${Date.now()}`,
      });

      console.log('✅ Location update successful:', response);

      // Also send via socket for real-time updates
      socketService.sendDriverLocation(driverId, currentLocation, activeRide?.id);
    } catch (error) {
      console.error('❌ Failed to update location:', error);
    }
  };

  const handleToggleOnline = () => {
    setIsOnline(!isOnline);
  };

  const handleAcceptRide = async () => {
    if (!incomingRide) return;

    try {
      const response = await driverAPI.acceptRide(driverId, incomingRide.id);
      console.log('Ride accepted:', response);
      
      setActiveRide(response.data.ride);
      setIncomingRide(null);
      socketService.joinRide(response.data.ride.id);
    } catch (error: any) {
      console.error('Failed to accept ride:', error);
      alert(error?.error?.message || 'Failed to accept ride');
      setIncomingRide(null);
    }
  };

  const handleRejectRide = () => {
    setIncomingRide(null);
  };

  const handleStartTrip = async () => {
    if (!activeRide || !driverId) return;

    try {
      console.log('🚗 Starting trip for ride:', activeRide.id);
      
      const response: any = await tripAPI.startTrip({
        ride_id: activeRide.id,
        driver_id: driverId,
      });

      console.log('✅ Trip started:', response);
      
      // Store the trip ID for later use
      setActiveTripId(response.data.trip.id);
      
      // Update ride status
      setActiveRide({ ...activeRide, status: 'TRIP_STARTED', trip_id: response.data.trip.id });
      
      alert('Trip started! You can now drive to the destination.');
    } catch (error: any) {
      console.error('Failed to start trip:', error);
      alert(error?.error?.message || 'Failed to start trip');
    }
  };

  const handleArrived = async () => {
    if (!activeRide || !driverId) return;

    try {
      console.log('📍 Driver arrived at pickup for ride:', activeRide.id);
      
      // Call API to mark as arrived (updates database)
      const response: any = await driverAPI.markArrived(driverId, activeRide.id);
      console.log('✅ Arrival confirmed:', response);
      
      // Update local state
      setActiveRide({ ...activeRide, status: 'DRIVER_ARRIVED' });
      
      alert('Marked as arrived! Waiting for rider to board.');
    } catch (error: any) {
      console.error('Failed to mark as arrived:', error);
      alert(error?.error?.message || 'Failed to update arrival status');
    }
  };

  const handleEndTrip = async () => {
    if (!activeRide || !activeTripId || !currentLocation) return;

    try {
      // Calculate distance and duration (in a real app, these would be tracked)
      const distance = Math.random() * 20 + 5; // Random between 5-25 km
      const duration = Math.floor(Math.random() * 40) + 15; // Random between 15-55 minutes
      
      console.log('🏁 Ending trip:', activeTripId);

      const response: any = await tripAPI.endTrip(activeTripId, {
        end_location: currentLocation,
        distance_km: parseFloat(distance.toFixed(2)),
        duration_minutes: duration,
      });

      console.log('✅ Trip ended:', response);
      
      // Update earnings
      const fareBreakdown = response.data?.fare_breakdown;
      if (fareBreakdown) {
        setTotalEarnings(prev => prev + fareBreakdown.totalFare);
        setTripsToday(prev => prev + 1);
        
        alert(
          `Trip completed!\n\n` +
          `Distance: ${response.data.trip.distance_km} km\n` +
          `Duration: ${response.data.trip.duration_minutes} min\n` +
          `Base Fare: ₹${fareBreakdown.baseFare}\n` +
          `Distance Fare: ₹${fareBreakdown.distanceFare}\n` +
          `Time Fare: ₹${fareBreakdown.timeFare}\n` +
          `Total: ₹${fareBreakdown.totalFare}`
        );
      }
      
      // Clear active ride and trip
      setActiveRide(null);
      setActiveTripId(null);
    } catch (error: any) {
      console.error('Failed to end trip:', error);
      alert(error?.error?.message || 'Failed to end trip');
    }
  };

  return (
    <div className="driver-dashboard">
      <h1>🚕 Driver Dashboard</h1>

      <div className="dashboard-grid">
        <div className="left-panel">
          <Card title="Status">
            <div className="status-section">
              <div className="online-toggle">
                <span className={`status-indicator ${isOnline ? 'online' : 'offline'}`}></span>
                <span className="status-text">
                  {isOnline ? '🟢 Online' : '🔴 Offline'}
                </span>
              </div>
              <Button
                variant={isOnline ? 'danger' : 'success'}
                onClick={handleToggleOnline}
                fullWidth
              >
                {isOnline ? 'Go Offline' : 'Go Online'}
              </Button>
            </div>
          </Card>

          <Card title="Earnings Summary">
            <div className="earnings-summary">
              <div className="earning-item">
                <h3>₹{totalEarnings}</h3>
                <p>Today's Earnings</p>
              </div>
              <div className="earning-item">
                <h3>{tripsToday}</h3>
                <p>Trips Completed</p>
              </div>
              <div className="earning-item">
                <h3>₹{Math.round(totalEarnings / tripsToday)}</h3>
                <p>Avg per Trip</p>
              </div>
            </div>
          </Card>

          {incomingRide && (
            <Card title="🔔 Incoming Ride Request!">
              <div className="ride-request">
                <div className="ride-details">
                  <p><strong>Pickup:</strong> {incomingRide.pickup_address}</p>
                  <p><strong>Destination:</strong> {incomingRide.destination_address}</p>
                  <p><strong>Vehicle:</strong> {incomingRide.vehicle_tier}</p>
                  <p><strong>Estimated Fare:</strong> ₹{incomingRide.estimated_fare}</p>
                  {incomingRide.surge_multiplier && incomingRide.surge_multiplier > 1 && (
                    <p className="surge">🔥 Surge {incomingRide.surge_multiplier}x</p>
                  )}
                </div>
                <div className="action-buttons">
                  <Button variant="success" onClick={handleAcceptRide}>
                    ✅ Accept
                  </Button>
                  <Button variant="danger" onClick={handleRejectRide}>
                    ❌ Reject
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {activeRide && (
            <Card title="🚗 Active Trip">
              <div className="active-trip">
                <div className="trip-status">
                  <span className="status-badge">{activeRide.status}</span>
                </div>
                <div className="trip-details">
                  <p><strong>Pickup:</strong> {activeRide.pickup_address}</p>
                  <p><strong>Destination:</strong> {activeRide.destination_address}</p>
                  <p><strong>Vehicle:</strong> {activeRide.vehicle_tier}</p>
                  <p><strong>Fare:</strong> ₹{activeRide.estimated_fare}</p>
                </div>
                <div className="trip-actions">
                  {activeRide.status === 'DRIVER_ASSIGNED' && (
                    <Button variant="success" onClick={handleArrived} fullWidth>
                      I've Arrived
                    </Button>
                  )}
                  {activeRide.status === 'DRIVER_ARRIVED' && (
                    <Button variant="primary" onClick={handleStartTrip} fullWidth>
                      Start Trip
                    </Button>
                  )}
                  {activeRide.status === 'TRIP_STARTED' && (
                    <Button variant="success" onClick={handleEndTrip} fullWidth>
                      End Trip
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        <div className="right-panel">
          <Card title="Map">
            <Map
              center={currentLocation}
              markers={[
                { position: currentLocation, label: 'You', type: 'driver' as const },
                ...(activeRide ? [
                  { position: activeRide.pickup_location, label: 'Pickup', type: 'pickup' as const },
                  { position: activeRide.destination_location, label: 'Destination', type: 'destination' as const },
                ] : [])
              ]}
              route={activeRide ? [currentLocation, activeRide.pickup_location, activeRide.destination_location] : []}
              height="600px"
            />
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DriverDashboard;

