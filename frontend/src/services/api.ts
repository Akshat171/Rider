import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

// Base API URL
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000/v1';

// Create axios instance with default config
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
apiClient.interceptors.response.use(
  (response) => {
    return response.data; // Return only the data part
  },
  (error) => {
    if (error.response) {
      // Handle 401 Unauthorized - logout user
      if (error.response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('driver');
        window.location.href = '/login';
      }
      
      // Return the error response data
      return Promise.reject(error.response.data);
    }
    
    // Network error or other errors
    return Promise.reject({
      success: false,
      error: {
        message: error.message || 'Network error. Please check your connection.',
      },
    });
  }
);

// ============================================
// Authentication API
// ============================================
export const authAPI = {
  register: (data: any) => {
    return apiClient.post('/auth/register', data);
  },

  login: (data: { email: string; password: string }) => {
    return apiClient.post('/auth/login', data);
  },

  logout: () => {
    return apiClient.post('/auth/logout');
  },

  getProfile: () => {
    return apiClient.get('/auth/me');
  },
};

// ============================================
// Geocoding API
// ============================================
export const geocodingAPI = {
  searchPlaces: (query: string) => {
    return apiClient.get('/geocoding/search', { params: { query } });
  },

  reverseGeocode: (lat: number, lng: number) => {
    return apiClient.get('/geocoding/reverse', { params: { lat, lng } });
  },

  getRoute: (data: {
    origin: { latitude: number; longitude: number };
    destination: { latitude: number; longitude: number };
  }) => {
    return apiClient.post('/geocoding/route', data);
  },
};

// ============================================
// Ride API
// ============================================
export const rideAPI = {
  createRide: (data: {
    pickup_location: { latitude: number; longitude: number };
    pickup_address: string;
    destination_location: { latitude: number; longitude: number };
    destination_address: string;
    vehicle_tier: string;
    payment_method?: string;
    request_id?: string;
  }) => {
    return apiClient.post('/rides', data);
  },

  getRide: (rideId: string) => {
    return apiClient.get(`/rides/${rideId}`);
  },
};

// ============================================
// Driver API
// ============================================
export const driverAPI = {
  updateLocation: (
    driverId: string,
    data: {
      location: { latitude: number; longitude: number };
      speed?: number;
      heading?: number;
      accuracy?: number;
      request_id: string;
    }
  ) => {
    return apiClient.post(`/drivers/${driverId}/location`, data);
  },

  acceptRide: (driverId: string, rideId: string) => {
    return apiClient.post(`/drivers/${driverId}/accept`, { ride_id: rideId });
  },
  markArrived: (driverId: string, rideId: string) => {
    return apiClient.post(`/drivers/${driverId}/arrived`, { ride_id: rideId });
  },
};

// ============================================
// Trip API
// ============================================
export const tripAPI = {
  startTrip: (data: {
    ride_id: string;
    driver_id: string;
  }) => {
    return apiClient.post('/trips/start', data);
  },

  getTripById: (tripId: string) => {
    return apiClient.get(`/trips/${tripId}`);
  },

  getTripByRideId: (rideId: string) => {
    return apiClient.get(`/rides/${rideId}/trip`);
  },

  pauseTrip: (tripId: string) => {
    return apiClient.post(`/trips/${tripId}/pause`);
  },

  resumeTrip: (tripId: string) => {
    return apiClient.post(`/trips/${tripId}/resume`);
  },

  endTrip: (
    tripId: string,
    data: {
      end_location: { latitude: number; longitude: number };
      distance_km: number;
      duration_minutes: number;
    }
  ) => {
    return apiClient.post(`/trips/${tripId}/end`, data);
  },
};

// ============================================
// Payment API
// ============================================
export const paymentAPI = {
  createPayment: (data: {
    trip_id: string;
    amount: number;
    payment_method: string;
  }) => {
    return apiClient.post('/payments', data);
  },
};

// Export the axios instance for custom requests
export default apiClient;

