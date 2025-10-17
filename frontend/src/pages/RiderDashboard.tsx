import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Map from '../components/Map';
import Card from '../components/Card';
import Button from '../components/Button';
import TripCompletionModal from '../components/TripCompletionModal';
import PaymentModal from '../components/PaymentModal';
import RideHistory from '../components/RideHistory';
import { rideAPI, geocodingAPI } from '../services/api';
import socketService from '../services/socket';
import { Ride, Location } from '../types';
import './RiderDashboard.css';

interface Place {
  name: string;
  address: string;
  location: Location;
}

const RiderDashboard: React.FC = () => {
  const { user } = useAuth();
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [pickupLocation, setPickupLocation] = useState<Location | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [destinationLocation, setDestinationLocation] = useState<Location | null>(null);
  const [destinationAddress, setDestinationAddress] = useState('');
  const [vehicleTier, setVehicleTier] = useState('ECONOMY');
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [driverLocation, setDriverLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Place[]>([]);
  const [searchingFor, setSearchingFor] = useState<'pickup' | 'destination' | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  
  // Payment and History States
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [completedTrip, setCompletedTrip] = useState<any>(null);
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Get user's current location on mount
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setCurrentLocation(location);
          // Reverse geocode to get address
          reverseGeocode(location, 'current');
        },
        (error) => {
          console.error('Geolocation error:', error);
          // Default to Delhi, India
          const defaultLocation = { latitude: 28.6139, longitude: 77.2090 };
          setCurrentLocation(defaultLocation);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    }
  }, []);

  // Load ride history on mount
  useEffect(() => {
    if (user?.id) {
      fetchRideHistory();
    }
  }, [user?.id]);

  const fetchRideHistory = async () => {
    try {
      setIsLoadingHistory(true);
      // For now, use local state - you can add API call later
      // const response: any = await rideAPI.getRiderHistory(user?.id || '');
      // setRideHistory(response.data?.rides || []);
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
    
    // Add completed trip to ride history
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
      
      // Add to beginning of history
      setRideHistory(prev => [newRide, ...prev]);
      
      console.log('✅ Trip added to ride history');
    }
    
    // Clear trip data
    setCompletedTrip(null);
    setShowCompletionModal(false);
  };

  // Listen for WebSocket events
  useEffect(() => {
    if (!activeRide) return;

    // Join the ride room for real-time updates
    socketService.joinRide(activeRide.id);

    // Listen for driver matched
    socketService.onDriverMatched((data) => {
      console.log('Driver matched:', data);
      setActiveRide((prev) => ({
        ...prev!,
        ...data.ride,
        status: 'DRIVER_ASSIGNED',
      }));
    });

    // Listen for driver location updates
    socketService.onDriverLocationUpdate((data) => {
      console.log('Driver location update:', data);
      if (data.location) {
        setDriverLocation(data.location);
      }
    });

    // Listen for driver arrived
    socketService.onDriverArrived((data) => {
      console.log('Driver arrived:', data);
      setActiveRide((prev) => ({
        ...prev!,
        status: 'DRIVER_ARRIVED',
      }));
    });

    // Listen for trip started
    socketService.onTripStarted((data) => {
      console.log('Trip started:', data);
      setActiveRide((prev) => ({
        ...prev!,
        status: 'TRIP_STARTED',
      }));
    });

    // Listen for no drivers available
    socketService.onNoDriversAvailable((data) => {
      console.log('❌ No drivers available:', data);
      
      // Clear active ride
      setActiveRide(null);
      setDriverLocation(null);
      
      // Show error message to user
      setError(data.message || 'No drivers are available right now. Please try again in a few minutes.');
      
      alert('⚠️ No Drivers Available\n\n' + (data.message || 'No drivers are online in your area. Please try again later.'));
    });

    // Listen for trip ended - SHOW PAYMENT MODAL
    socketService.onTripEnded((data) => {
      console.log('🏁 Trip ended:', data);
      
      // Prepare trip data for completion modal
      const tripData = {
        id: data.trip.id,
        ride_id: activeRide.id,
        distance_km: data.trip.distance_km || 0,
        duration_minutes: data.trip.duration_minutes || 0,
        pickup_address: activeRide.pickup_address || 'Pickup Location',
        destination_address: activeRide.destination_address || 'Destination',
        driver_name: activeRide.driver_first_name 
          ? `${activeRide.driver_first_name} ${activeRide.driver_last_name || ''}`
          : 'Your Driver',
        total_fare: data.trip.total_fare || data.fare_breakdown?.totalFare || 0,
        fare_breakdown: {
          baseFare: data.fare_breakdown?.baseFare || data.trip.base_fare || 50,
          distanceFare: data.fare_breakdown?.distanceFare || data.trip.distance_fare || 150,
          timeFare: data.fare_breakdown?.timeFare || data.trip.time_fare || 75,
          totalFare: data.trip.total_fare || data.fare_breakdown?.totalFare || 275
        }
      };
      
      // Save completed trip data
      setCompletedTrip(tripData);
      
      // Clear active ride and driver location
      setActiveRide(null);
      setDriverLocation(null);
      
      // Show completion modal IMMEDIATELY
      setShowCompletionModal(true);
      
      console.log('✅ Showing trip completion modal');
    });

    return () => {
      socketService.leaveRide(activeRide.id);
    };
  }, [activeRide]);

  const reverseGeocode = async (location: Location, type: 'current' | 'pickup' | 'destination') => {
    try {
      const response: any = await geocodingAPI.reverseGeocode(location.latitude, location.longitude);
      const address = response.data?.address || `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`;
      
      if (type === 'current' || type === 'pickup') {
        setPickupAddress(address);
      } else if (type === 'destination') {
        setDestinationAddress(address);
      }
    } catch (error) {
      console.error('Reverse geocode error:', error);
    }
  };

  const handleUseMyLocation = () => {
    if (currentLocation) {
      setPickupLocation(currentLocation);
      reverseGeocode(currentLocation, 'pickup');
    }
  };

  const handleSearchPlaces = async (query: string) => {
    if (query.length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    try {
      const response: any = await geocodingAPI.searchPlaces(query);
      console.log('🔍 Search response:', response);
      
      // Handle response structure: response.data is an array directly
      const places = Array.isArray(response.data) ? response.data : (response.data?.places || []);
      
      console.log('📍 Places found:', places);
      
      setSearchResults(
        places.map((place: any) => ({
          name: place.name || place.address,
          address: place.address || place.name,
          // Handle both 'coordinates' and 'location' property names
          location: place.coordinates || place.location || {
            latitude: place.latitude || 0,
            longitude: place.longitude || 0,
          },
        }))
      );
    } catch (error) {
      console.error('Search places error:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectPlace = (place: Place) => {
    if (searchingFor === 'pickup') {
      setPickupLocation(place.location);
      setPickupAddress(place.address);
    } else if (searchingFor === 'destination') {
      setDestinationLocation(place.location);
      setDestinationAddress(place.address);
    }
    setSearchQuery('');
    setSearchResults([]);
    setSearchingFor(null);
    setIsSearching(false);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
    setSearchingFor(null);
    setIsSearching(false);
  };

  const handleRequestRide = async () => {
    if (!pickupLocation || !destinationLocation) {
      setError('Please select pickup and destination locations');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response: any = await rideAPI.createRide({
        pickup_location: pickupLocation,
        pickup_address: pickupAddress || 'Pickup Location',
        destination_location: destinationLocation,
        destination_address: destinationAddress || 'Destination',
        vehicle_tier: vehicleTier,
        payment_method: 'CASH',
        request_id: `ride-${Date.now()}`,
      });

      console.log('Ride created:', response);
      setActiveRide(response.data);
    } catch (err: any) {
      console.error('Failed to create ride:', err);
      setError(err?.error?.message || 'Failed to request ride. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelRide = () => {
    setActiveRide(null);
    setDriverLocation(null);
  };

  // Calculate map center and markers
  const getMapCenter = (): Location => {
    if (driverLocation) return driverLocation;
    if (pickupLocation) return pickupLocation;
    if (currentLocation) return currentLocation;
    return { latitude: 28.6139, longitude: 77.2090 }; // Default to Delhi
  };

  const getMapMarkers = () => {
    const markers: any[] = [];

    if (pickupLocation) {
      markers.push({
        position: pickupLocation,
        label: 'Pickup',
        type: 'pickup',
        popup: pickupAddress,
      });
    }

    if (destinationLocation) {
      markers.push({
        position: destinationLocation,
        label: 'Destination',
        type: 'destination',
        popup: destinationAddress,
      });
    }

    if (driverLocation && activeRide) {
      markers.push({
        position: driverLocation,
        label: 'Driver',
        type: 'driver',
        popup: `${activeRide.driver_first_name || 'Driver'} is on the way`,
      });
    }

    return markers;
  };

  const getRoutePoints = () => {
    const points: Location[] = [];
    if (driverLocation) points.push(driverLocation);
    if (pickupLocation) points.push(pickupLocation);
    if (destinationLocation) points.push(destinationLocation);
    return points;
  };

  return (
    <div className="rider-dashboard">
      <h1>🚗 Book a Ride</h1>

      <div className="dashboard-grid">
        <div className="left-panel">
          {!activeRide ? (
            <Card title="Request a Ride">
              {error && <div className="error-message">{error}</div>}

              <div className="form-section">
                <label>📍 Pickup Location</label>
                <div className="location-input-group">
                  <div className="input-wrapper">
                    <input
                      type="text"
                      value={searchingFor === 'pickup' ? searchQuery : pickupAddress}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSearchingFor('pickup');
                        handleSearchPlaces(e.target.value);
                      }}
                      onFocus={() => {
                        if (pickupAddress && searchingFor !== 'pickup') {
                          setSearchingFor('pickup');
                          setSearchQuery(pickupAddress);
                        }
                      }}
                      placeholder="Search for pickup location..."
                      className="location-input"
                    />
                    {searchingFor === 'pickup' && searchQuery && (
                      <button className="clear-button" onClick={handleClearSearch}>
                        ✕
                      </button>
                    )}
                  </div>
                  <Button onClick={handleUseMyLocation} variant="secondary">
                    📍 My Location
                  </Button>
                </div>

                {searchingFor === 'pickup' && (
                  <>
                    {isSearching && (
                      <div className="search-loading">
                        <div className="search-spinner"></div>
                        <span>Searching...</span>
                      </div>
                    )}
                    {!isSearching && searchQuery.length >= 3 && searchResults.length === 0 && (
                      <div className="no-results">
                        <span>🔍 No locations found</span>
                        <p>Try a different search term</p>
                      </div>
                    )}
                    {!isSearching && searchResults.length > 0 && (
                      <div className="search-results">
                        <div className="results-header">
                          <span className="results-count">{searchResults.length} locations found</span>
                        </div>
                        {searchResults.map((place, index) => (
                          <div
                            key={index}
                            className="search-result-item"
                            onClick={() => handleSelectPlace(place)}
                          >
                            <div className="result-icon">📍</div>
                            <div className="result-content">
                              <div className="result-name">{place.name}</div>
                              <div className="result-address">{place.address}</div>
                            </div>
                            <div className="result-arrow">→</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="form-section">
                <label>🏁 Destination</label>
                <div className="input-wrapper">
                  <input
                    type="text"
                    value={searchingFor === 'destination' ? searchQuery : destinationAddress}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchingFor('destination');
                      handleSearchPlaces(e.target.value);
                    }}
                    onFocus={() => {
                      if (destinationAddress && searchingFor !== 'destination') {
                        setSearchingFor('destination');
                        setSearchQuery(destinationAddress);
                      }
                    }}
                    placeholder="Search for destination..."
                    className="location-input"
                  />
                  {searchingFor === 'destination' && searchQuery && (
                    <button className="clear-button" onClick={handleClearSearch}>
                      ✕
                    </button>
                  )}
                </div>

                {searchingFor === 'destination' && (
                  <>
                    {isSearching && (
                      <div className="search-loading">
                        <div className="search-spinner"></div>
                        <span>Searching...</span>
                      </div>
                    )}
                    {!isSearching && searchQuery.length >= 3 && searchResults.length === 0 && (
                      <div className="no-results">
                        <span>🔍 No locations found</span>
                        <p>Try a different search term</p>
                      </div>
                    )}
                    {!isSearching && searchResults.length > 0 && (
                      <div className="search-results">
                        <div className="results-header">
                          <span className="results-count">{searchResults.length} locations found</span>
                        </div>
                        {searchResults.map((place, index) => (
                          <div
                            key={index}
                            className="search-result-item"
                            onClick={() => handleSelectPlace(place)}
                          >
                            <div className="result-icon">🏁</div>
                            <div className="result-content">
                              <div className="result-name">{place.name}</div>
                              <div className="result-address">{place.address}</div>
                            </div>
                            <div className="result-arrow">→</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="form-section">
                <label>Vehicle Type</label>
                <select
                  value={vehicleTier}
                  onChange={(e) => setVehicleTier(e.target.value)}
                  className="vehicle-select"
                >
                  <option value="ECONOMY">🚗 Economy - ₹10/km</option>
                  <option value="PREMIUM">🚙 Premium - ₹15/km</option>
                  <option value="LUXURY">🚘 Luxury - ₹25/km</option>
                  <option value="XL">🚐 XL - ₹18/km</option>
                </select>
              </div>

              <Button
                onClick={handleRequestRide}
                disabled={loading || !pickupLocation || !destinationLocation}
                fullWidth
                variant="success"
              >
                {loading ? 'Requesting...' : 'Request Ride'}
              </Button>
            </Card>
          ) : (
            <Card title={`Ride ${activeRide.status.replace(/_/g, ' ')}`}>
              <div className="ride-status">
                <div className="status-badge">{activeRide.status}</div>

                <div className="ride-details">
                  <p>
                    <strong>Pickup:</strong> {activeRide.pickup_address}
                  </p>
                  <p>
                    <strong>Destination:</strong> {activeRide.destination_address}
                  </p>
                  <p>
                    <strong>Vehicle:</strong> {activeRide.vehicle_tier}
                  </p>
                  <p>
                    <strong>Estimated Fare:</strong> ₹{activeRide.estimated_fare}
                  </p>
                  {activeRide.surge_multiplier && activeRide.surge_multiplier > 1 && (
                    <p className="surge">🔥 Surge {activeRide.surge_multiplier}x</p>
                  )}
                </div>

                {activeRide.status === 'DRIVER_ASSIGNED' && activeRide.driver_first_name && (
                  <div className="driver-info">
                    <h3>Driver Details</h3>
                    <p>
                      <strong>Name:</strong> {activeRide.driver_first_name}{' '}
                      {activeRide.driver_last_name}
                    </p>
                    <p>
                      <strong>Phone:</strong> {activeRide.driver_phone}
                    </p>
                    <p>
                      <strong>Rating:</strong> ⭐ {activeRide.driver_rating?.toFixed(1) || 'N/A'}
                    </p>
                  </div>
                )}

                {activeRide.status === 'SEARCHING' && (
                  <div className="searching-animation">
                    <div className="spinner"></div>
                    <p>Searching for nearby drivers...</p>
                  </div>
                )}

                {activeRide.status === 'SEARCHING' && (
                  <Button onClick={handleCancelRide} variant="danger" fullWidth>
                    Cancel Request
                  </Button>
                )}
              </div>
            </Card>
          )}

          <Card title="Ride History">
            {isLoadingHistory ? (
              <div className="loading-history">
                <div className="spinner"></div>
                <p>Loading your rides...</p>
              </div>
            ) : (
              <RideHistory rides={rideHistory} />
            )}
          </Card>
        </div>

        <div className="right-panel">
          <Card title="Map">
            <Map
              center={getMapCenter()}
              markers={getMapMarkers()}
              route={getRoutePoints()}
              height="600px"
            />
          </Card>
        </div>
      </div>

      {/* Trip Completion Modal - Shows IMMEDIATELY after trip ends */}
      {showCompletionModal && completedTrip && (
        <TripCompletionModal
          isOpen={showCompletionModal}
          tripData={completedTrip}
          onProceedToPayment={() => {
            console.log('📱 Proceeding to payment...');
            setShowCompletionModal(false);
            setShowPaymentModal(true);
          }}
        />
      )}

      {/* Payment Modal - Shows after "Proceed to Payment" clicked */}
      {showPaymentModal && completedTrip && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            console.log('❌ Payment cancelled');
            setShowPaymentModal(false);
            setCompletedTrip(null);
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

