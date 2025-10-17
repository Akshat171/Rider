require('dotenv').config();
// require('newrelic'); // Temporarily disabled - Express 5 compatibility issue

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const database = require('./config/database');
const redisClient = require('./config/redis');
const routes = require('./routes');
const SocketHandler = require('./websocket/socketHandler');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { closeQueue } = require('./services/queue/locationQueue');
const { closeOfferQueue } = require('./services/queue/offerQueue');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.SOCKET_IO_CORS_ORIGIN || 'http://localhost:3001',
    methods: ['GET', 'POST'],
    credentials: true
  },
  path: process.env.SOCKET_IO_PATH || '/socket.io'
});

// Middleware
app.use(helmet());
app.use(cors({
  // origin: process.env.CORS_ORIGIN || 'http://localhost:3001',
  // credentials: true
}));

// Stripe webhook needs raw body - must come BEFORE express.json()
app.use(
  `/${process.env.API_VERSION || 'v1'}/payments/webhook`,
  express.raw({ type: 'application/json' })
);

// Regular JSON parsing for all other routes
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan(process.env.LOG_FORMAT || 'combined'));

// Request logging
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`, {
    body: req.body,
    query: req.query,
    params: req.params
  });
  next();
});

// Make io accessible to routes
app.set('io', io);

// API Routes
app.use(`/${process.env.API_VERSION || 'v1'}`, routes);

// 404 Handler
app.use(notFoundHandler);

// Error Handler (must be last)
app.use(errorHandler);

// Initialize WebSocket Handler
const socketHandler = new SocketHandler(io);
socketHandler.initialize();

// Make socket handler available globally
global.socketHandler = socketHandler;

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing server gracefully...');
  
  server.close(async () => {
    console.log('HTTP server closed');
    
    try {
      await closeQueue();
      console.log('Location queue closed');
      
      await closeOfferQueue();
      console.log('Offer queue closed');
      
      await database.close();
      console.log('Database connection closed');
      
      await redisClient.close();
      console.log('Redis connection closed');
      
      process.exit(0);
    } catch (error) {
      console.error('Error during shutdown:', error);
      process.exit(1);
    }
  });
});

// Start server
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log('========================================');
  console.log(`🚗 Ride Hailing Server Started`);
  console.log('========================================');
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Server running on port: ${PORT}`);
  console.log(`API Base URL: http://localhost:${PORT}/${process.env.API_VERSION || 'v1'}`);
  console.log(`WebSocket URL: http://localhost:${PORT}${process.env.SOCKET_IO_PATH || '/socket.io'}`);
  console.log(`Health Check: http://localhost:${PORT}/${process.env.API_VERSION || 'v1'}/health`);
  console.log('========================================');
});

module.exports = { app, server, io };