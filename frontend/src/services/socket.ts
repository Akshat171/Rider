import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:3000';

class SocketService {
  private socket: Socket | null = null;
  private userId: string | null = null;
  private userType: 'rider' | 'driver' | 'admin' | null = null;

  /**
   * Connect to WebSocket server
   */
  connect(userId: string, userType: 'rider' | 'driver' | 'admin') {
    if (this.socket?.connected) {
      console.log('Socket already connected');
      return;
    }

    console.log('🔌 Connecting to socket...', { userId, userType });

    this.userId = userId;
    this.userType = userType;

    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    // Connection events
    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket?.id);
      console.log('📝 Registering user:', { userId: this.userId, userType: this.userType });
      
      // Register user with the server
      this.socket?.emit('register', {
        userId: this.userId,
        userType: this.userType,
      });
    });

    // Listen for registration confirmation
    this.socket.on('registered', (data) => {
      console.log('✅ Registration confirmed:', data);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('🔴 Socket connection error:', error);
    });

    this.socket.on('error', (error) => {
      console.error('🔴 Socket error:', error);
    });
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    if (this.socket) {
      console.log('🔌 Disconnecting socket...');
      this.socket.disconnect();
      this.socket = null;
      this.userId = null;
      this.userType = null;
    }
  }

  /**
   * Join a ride room for real-time updates
   */
  joinRide(rideId: string) {
    if (!this.socket) {
      console.warn('Socket not connected');
      return;
    }

    console.log('🚗 Joining ride room:', rideId);
    this.socket.emit('join:ride', rideId);
  }

  /**
   * Leave a ride room
   */
  leaveRide(rideId: string) {
    if (!this.socket) return;

    console.log('🚗 Leaving ride room:', rideId);
    this.socket.emit('leave:ride', rideId);
  }

  /**
   * Send driver location update (for real-time tracking)
   */
  sendDriverLocation(
    driverId: string,
    location: { latitude: number; longitude: number },
    rideId?: string
  ) {
    if (!this.socket) {
      console.warn('Socket not connected');
      return;
    }

    this.socket.emit('driver:location', {
      driver_id: driverId,
      location,
      ride_id: rideId,
      timestamp: new Date().toISOString(),
    });
  }

  // ============================================
  // Rider Event Listeners
  // ============================================

  /**
   * Listen for driver matched event
   */
  onDriverMatched(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('ride:driver:matched', (data) => {
      console.log('🚗 Driver matched:', data);
      callback(data);
    });
  }

  /**
   * Listen for driver location updates
   */
  onDriverLocationUpdate(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('driver:location:update', (data) => {
      console.log('📍 Driver location update:', data);
      callback(data);
    });
  }

  /**
   * Listen for driver arrived event
   */
  onDriverArrived(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('ride:driver:arrived', (data) => {
      console.log('🏁 Driver arrived:', data);
      callback(data);
    });
  }

  /**
   * Listen for trip started event
   */
  onTripStarted(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('trip:started', (data) => {
      console.log('🚗 Trip started:', data);
      callback(data);
    });
  }

  /**
   * Listen for trip ended event
   */
  onTripEnded(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('trip:ended', (data) => {
      console.log('🏁 Trip ended:', data);
      callback(data);
    });
  }

  /**
   * Listen for ride cancelled event
   */
  onRideCancelled(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('ride:cancelled', (data) => {
      console.log('❌ Ride cancelled:', data);
      callback(data);
    });
  }

  /**
   * Listen for payment completed event
   */
  onPaymentCompleted(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('payment:completed', (data) => {
      console.log('💰 Payment completed:', data);
      callback(data);
    });
  }

  // ============================================
  // Driver Event Listeners
  // ============================================

  /**
   * Listen for ride requests (driver receives this)
   */
  onRideRequested(callback: (data: any) => void) {
    if (!this.socket) {
      console.error('❌ Cannot listen for ride requests: socket not connected');
      return;
    }
    
    console.log('👂 Setting up listener for ride:requested event');
    
    this.socket.on('ride:requested', (data) => {
      console.log('🔔🔔🔔 NEW RIDE REQUEST RECEIVED!', data);
      callback(data);
    });
  }

  /**
   * Listen for ride assignment timeout
   */
  onRideTimeout(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('ride:timeout', (data) => {
      console.log('⏰ Ride request timeout:', data);
      callback(data);
    });
  }

  /**
   * Listen for no drivers available
   */
  onNoDriversAvailable(callback: (data: any) => void) {
    if (!this.socket) return;
    
    this.socket.on('ride:no_drivers', (data) => {
      console.log('❌ No drivers available:', data);
      callback(data);
    });
  }

  // ============================================
  // Generic Event Listeners
  // ============================================

  /**
   * Remove all listeners for a specific event
   */
  off(event: string) {
    if (!this.socket) return;
    this.socket.off(event);
  }

  /**
   * Remove all listeners
   */
  offAll() {
    if (!this.socket) return;
    this.socket.offAny();
  }

  /**
   * Get socket instance (for custom events)
   */
  getSocket(): Socket | null {
    return this.socket;
  }

  /**
   * Check if socket is connected
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }
}

// Export singleton instance
export default new SocketService();

