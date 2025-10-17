const { WebSocketEvents } = require('../config/constants');

class SocketHandler {
  constructor(io) {
    this.io = io;
    this.userSockets = new Map(); // Map userId to socket.id
  }

  initialize() {
    this.io.on('connection', (socket) => {
      console.log(`✅ Client connected: ${socket.id}`);

      // Handle user authentication/registration
      socket.on('register', (data) => {
        const { userId, userType } = data; // userType: 'rider' or 'driver'
        
        console.log(`📝 [SOCKET] Registration request:`, {
          userId,
          userType,
          socketId: socket.id
        });
        
        // Store socket mapping
        this.userSockets.set(userId, socket.id);
        
        // Join user-specific room
        socket.join(`user:${userId}`);
        
        if (userType === 'driver') {
          socket.join('drivers');
          console.log(`✅ [SOCKET] Driver ${userId} joined 'drivers' room`);
        } else if (userType === 'rider') {
          socket.join('riders');
          console.log(`✅ [SOCKET] Rider ${userId} joined 'riders' room`);
        }
        
        console.log(`✅ [SOCKET] User ${userId} (${userType}) registered with socket ${socket.id}`);
        console.log(`📊 [SOCKET] Total connected users: ${this.userSockets.size}`);
        
        socket.emit('registered', { 
          success: true, 
          userId,
          socketId: socket.id 
        });
      });

      // Handle driver location updates (real-time streaming)
      socket.on('driver:location', (data) => {
        const { driver_id, location, ride_id } = data;
        
        // Broadcast to specific rider if ride is active
        if (ride_id) {
          this.io.to(`ride:${ride_id}`).emit(WebSocketEvents.DRIVER_LOCATION_UPDATE, {
            driver_id,
            location,
            timestamp: new Date().toISOString()
          });
        }
      });

      // Handle ride room joins
      socket.on('join:ride', (rideId) => {
        socket.join(`ride:${rideId}`);
        console.log(`Socket ${socket.id} joined ride room: ${rideId}`);
      });

      // Handle ride room leaves
      socket.on('leave:ride', (rideId) => {
        socket.leave(`ride:${rideId}`);
        console.log(`Socket ${socket.id} left ride room: ${rideId}`);
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log(`❌ Client disconnected: ${socket.id}`);
        
        // Remove from user sockets map
        for (const [userId, socketId] of this.userSockets.entries()) {
          if (socketId === socket.id) {
            this.userSockets.delete(userId);
            console.log(`User ${userId} disconnected`);
            break;
          }
        }
      });
    });
  }

  // Emit events to specific users or rooms

  /**
   * Notify rider that a driver has been matched
   */
  notifyDriverMatched(riderId, rideId, driverDetails) {
    this.io.to(`user:${riderId}`).emit(WebSocketEvents.DRIVER_MATCHED, {
      ride_id: rideId,
      driver: driverDetails,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Notify rider that driver has arrived
   */
  notifyDriverArrived(riderId, rideId) {
    this.io.to(`user:${riderId}`).emit(WebSocketEvents.DRIVER_ARRIVED, {
      ride_id: rideId,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Notify both rider and driver that trip has started
   */
  notifyTripStarted(riderId, driverId, tripDetails) {
    const event = {
      trip: tripDetails,
      timestamp: new Date().toISOString()
    };
    
    this.io.to(`user:${riderId}`).emit(WebSocketEvents.TRIP_STARTED, event);
    this.io.to(`user:${driverId}`).emit(WebSocketEvents.TRIP_STARTED, event);
  }

  /**
   * Notify both rider and driver that trip has ended
   */
  notifyTripEnded(riderId, driverId, tripDetails, fareBreakdown) {
    const event = {
      trip: tripDetails,
      fare: fareBreakdown,
      timestamp: new Date().toISOString()
    };
    
    this.io.to(`user:${riderId}`).emit(WebSocketEvents.TRIP_ENDED, event);
    this.io.to(`user:${driverId}`).emit(WebSocketEvents.TRIP_ENDED, event);
  }

  /**
   * Notify rider about payment status
   */
  notifyPaymentCompleted(riderId, paymentDetails) {
    this.io.to(`user:${riderId}`).emit(WebSocketEvents.PAYMENT_COMPLETED, {
      payment: paymentDetails,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Notify about ride cancellation
   */
  notifyRideCancelled(riderId, driverId, rideId, reason) {
    const event = {
      ride_id: rideId,
      reason,
      timestamp: new Date().toISOString()
    };
    
    if (riderId) {
      this.io.to(`user:${riderId}`).emit(WebSocketEvents.RIDE_CANCELLED, event);
    }
    if (driverId) {
      this.io.to(`user:${driverId}`).emit(WebSocketEvents.RIDE_CANCELLED, event);
    }
  }

  /**
   * Send notification to specific user
   */
  sendNotification(userId, notification) {
    this.io.to(`user:${userId}`).emit(WebSocketEvents.NOTIFICATION, {
      ...notification,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Notify driver about payment completion
   */
  notifyPaymentCompletedToDriver(userId, driverId, paymentDetails) {
    this.io.to(`user:${userId}`).emit('payment:completed', {
      ...paymentDetails,
      timestamp: new Date().toISOString()
    });
    
    console.log(`💰 [SOCKET] Payment notification sent to driver ${driverId} (user: ${userId})`);
  }

  /**
   * Broadcast driver location to ride room
   */
  broadcastDriverLocation(rideId, driverId, location) {
    this.io.to(`ride:${rideId}`).emit(WebSocketEvents.DRIVER_LOCATION_UPDATE, {
      driver_id: driverId,
      location,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Check if a user is connected via WebSocket
   * @param {string} userId - User ID to check
   * @returns {boolean} True if connected
   */
  isUserConnected(userId) {
    return this.userSockets.has(userId);
  }

  /**
   * Get all connected user IDs
   * @returns {Array<string>} Array of connected user IDs
   */
  getConnectedUsers() {
    return Array.from(this.userSockets.keys());
  }

  /**
   * Offer ride to driver
   * @param {string} userId - User ID (used for WebSocket room)
   * @param {string} driverId - Driver ID (for logging/reference)
   * @param {object} rideDetails - Ride details to send
   */
  offerRideToDriver(userId, driverId, rideDetails) {
    // ✅ FIX: Use userId for room (sockets register with user_id)
    const room = `user:${userId}`;
    const event = WebSocketEvents.RIDE_REQUESTED;
    const data = {
      ride: rideDetails,
      expires_at: new Date(Date.now() + 15000).toISOString(), // 15 seconds timeout
      timestamp: new Date().toISOString()
    };

    console.log(`🔔 [SOCKET] Emitting ${event} to room ${room}:`, {
      userId,
      driverId,
      rideId: rideDetails.id,
      pickup: rideDetails.pickup_address,
      destination: rideDetails.destination_address
    });

    this.io.to(room).emit(event, data);

    // Check if user is connected (using userId, not driverId)
    const socketId = this.userSockets.get(userId);
    if (socketId) {
      console.log(`✅ [SOCKET] Driver ${driverId} (user: ${userId}) is connected (socket: ${socketId})`);
    } else {
      console.warn(`⚠️  [SOCKET] Driver ${driverId} (user: ${userId}) not found in connected sockets!`);
      console.log('Connected users:', Array.from(this.userSockets.keys()));
    }
  }
}

module.exports = SocketHandler;