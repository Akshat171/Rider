import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authAPI } from '../services/api';
import socketService from '../services/socket';

interface User {
  id: string;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role: 'RIDER' | 'DRIVER' | 'ADMIN';
}

interface Driver {
  driver_id: string;
  vehicle_tier: string;
  vehicle: string;
  vehicle_plate: string;
  rating: number;
  total_trips: number;
}

interface AuthContextType {
  user: User | null;
  driver: Driver | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  isRider: boolean;
  isDriver: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    const storedDriver = localStorage.getItem('driver');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
      if (storedDriver) {
        setDriver(JSON.parse(storedDriver));
      }

      // Connect socket with stored user
      const parsedUser = JSON.parse(storedUser);
      socketService.connect(
        parsedUser.id,
        parsedUser.role.toLowerCase() as 'rider' | 'driver' | 'admin'
      );
    }

    setLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response: any = await authAPI.login({ email, password });

      // API client interceptor already unwraps response.data
      const { user: userData, driver: driverData, token: authToken } = response.data || response;

      // Save to state
      setUser(userData);
      setDriver(driverData || null);
      setToken(authToken);

      // Save to localStorage
      localStorage.setItem('token', authToken);
      localStorage.setItem('user', JSON.stringify(userData));
      if (driverData) {
        localStorage.setItem('driver', JSON.stringify(driverData));
      }

      // Connect socket
      socketService.connect(
        userData.id,
        userData.role.toLowerCase() as 'rider' | 'driver' | 'admin'
      );
    } catch (error: any) {
      console.error('Login error:', error);
      throw new Error(error?.error?.message || error?.message || 'Login failed');
    }
  };

  const register = async (data: any) => {
    try {
      const response: any = await authAPI.register(data);

      // API client interceptor already unwraps response.data
      const { user: userData, driver: driverData, token: authToken } = response.data || response;

      // Save to state
      setUser(userData);
      setDriver(driverData || null);
      setToken(authToken);

      // Save to localStorage
      localStorage.setItem('token', authToken);
      localStorage.setItem('user', JSON.stringify(userData));
      if (driverData) {
        localStorage.setItem('driver', JSON.stringify(driverData));
      }

      // Connect socket
      socketService.connect(
        userData.id,
        userData.role.toLowerCase() as 'rider' | 'driver' | 'admin'
      );
    } catch (error: any) {
      console.error('Registration error:', error);
      throw new Error(error?.error?.message || error?.message || 'Registration failed');
    }
  };

  const logout = () => {
    // Call logout API (optional - just to update driver status)
    authAPI.logout().catch(console.error);

    // Clear state
    setUser(null);
    setDriver(null);
    setToken(null);

    // Clear localStorage
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('driver');

    // Disconnect socket
    socketService.disconnect();
  };

  const value: AuthContextType = {
    user,
    driver,
    token,
    loading,
    login,
    register,
    logout,
    isAuthenticated: !!user,
    isRider: user?.role === 'RIDER',
    isDriver: user?.role === 'DRIVER',
    isAdmin: user?.role === 'ADMIN',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
