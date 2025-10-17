// Types for the Rider App

export interface Location {
  latitude: number;
  longitude: number;
}

export interface User {
  id: string;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role: 'RIDER' | 'DRIVER' | 'ADMIN';
  rating?: number;
  created_at?: string;
}

export interface Driver {
  driver_id: string;
  user_id: string;
  license_number: string;
  vehicle_tier: 'ECONOMY' | 'PREMIUM' | 'LUXURY';
  vehicle_make?: string;
  vehicle_model?: string;
  vehicle_year?: number;
  vehicle_plate: string;
  status: 'ONLINE' | 'OFFLINE' | 'BUSY';
  rating?: number;
  total_trips?: number;
  is_verified?: boolean;
  created_at?: string;
}

export interface Ride {
  id: string;
  rider_id: string;
  driver_id?: string;
  pickup_location: Location;
  pickup_address: string;
  destination_location: Location;
  destination_address: string;
  vehicle_tier: 'ECONOMY' | 'PREMIUM' | 'LUXURY';
  status: 'SEARCHING' | 'DRIVER_ASSIGNED' | 'DRIVER_ARRIVED' | 'TRIP_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  estimated_fare: number;
  surge_multiplier?: number;
  driver_assigned_at?: string;
  driver_arrived_at?: string;
  trip_started_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  version?: number;
  created_at?: string;
  updated_at?: string;
  trip_id?: string;
  // Driver info (if joined with driver table)
  driver_first_name?: string;
  driver_last_name?: string;
  driver_phone?: string;
  driver_rating?: number;
  // Rider info
  rider_first_name?: string;
  rider_last_name?: string;
  rider_phone?: string;
}

export interface Trip {
  id: string;
  ride_id: string;
  driver_id: string;
  rider_id: string;
  start_location: Location;
  end_location?: Location;
  base_fare: number;
  distance_km?: number;
  duration_minutes?: number;
  total_fare?: number;
  surge_amount?: number;
  status: 'ACTIVE' | 'PAUSED' | 'RESUMED' | 'COMPLETED' | 'CANCELLED';
  started_at?: string;
  ended_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Payment {
  id: string;
  trip_id: string;
  amount: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  payment_method?: string;
  transaction_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AuthContextType {
  user: User | null;
  driver: Driver | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (data: any) => Promise<void>;
}
