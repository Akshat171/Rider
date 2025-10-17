# Rider App - Frontend

A modern, feature-rich ride-hailing application frontend built with React, TypeScript, and real-time WebSocket communication.

## ✨ Features

### For Riders
- 🚗 **Real-time Ride Booking** - Request rides with live GPS location
- 📍 **Smart Location** - Auto-detect current location or search places
- 🗺️ **Interactive Maps** - Track driver location in real-time
- 💬 **Live Updates** - Real-time notifications via WebSocket
- 👤 **Driver Info** - See driver details, rating, and vehicle info
- 📊 **Ride History** - View past rides and receipts

### For Drivers
- 📱 **Online/Offline Toggle** - Control availability status
- 🚘 **Live Location Sharing** - Automatic GPS updates every 5 seconds
- 🔔 **Ride Requests** - Receive and accept ride notifications
- 💰 **Earnings Tracker** - Track daily earnings and trip count
- 🗺️ **Route Navigation** - View pickup and destination on map
- ✅ **Trip Management** - Update trip status (arrived, started, ended)

### For Admins
- 📊 **Dashboard Analytics** - System statistics and metrics
- 📈 **Real-time Monitoring** - Active rides, drivers, and users
- 🔧 **System Status** - Health monitoring for all services
- 📝 **Activity Feed** - Recent events and actions

## 🚀 Getting Started

### Prerequisites
- Node.js 16+ installed
- Backend server running on `http://localhost:3000`
- npm or yarn package manager

### Installation

```bash
# Navigate to frontend directory
cd /Users/akshat/Desktop/Rider/frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit .env with your configuration
# REACT_APP_API_URL=http://localhost:3000/v1
# REACT_APP_SOCKET_URL=http://localhost:3000
```

### Development

```bash
# Start development server
npm start

# Application will open at http://localhost:3001
```

### Production Build

```bash
# Create optimized production build
npm run build

# Build output will be in the 'build' directory
```

## 📁 Project Structure

```
frontend/
├── public/                 # Static assets
├── src/
│   ├── components/        # Reusable UI components
│   │   ├── Button.tsx     # Custom button component
│   │   ├── Card.tsx       # Card container component
│   │   └── Map.tsx        # Interactive map with markers
│   ├── context/          # React Context providers
│   │   └── AuthContext.tsx # Authentication state management
│   ├── pages/            # Page components
│   │   ├── Login.tsx      # Login page
│   │   ├── Register.tsx   # Registration page
│   │   ├── RiderDashboard.tsx    # Rider dashboard
│   │   ├── DriverDashboard.tsx   # Driver dashboard
│   │   └── AdminDashboard.tsx    # Admin dashboard
│   ├── services/         # API and WebSocket services
│   │   ├── api.ts         # Axios-based API client
│   │   └── socket.ts      # Socket.IO WebSocket client
│   ├── types/            # TypeScript type definitions
│   │   └── index.ts       # Shared types
│   ├── App.tsx           # Main app component with routing
│   ├── App.css           # Global app styles
│   └── index.tsx         # Application entry point
├── package.json          # Dependencies and scripts
└── tsconfig.json         # TypeScript configuration
```

## 🔧 Technologies Used

- **React 19** - UI library
- **TypeScript** - Type-safe JavaScript
- **React Router** - Client-side routing
- **Axios** - HTTP client
- **Socket.IO Client** - WebSocket communication
- **React Leaflet** - Interactive maps
- **Leaflet** - Open-source mapping library

## 🔐 Authentication

The app uses JWT-based authentication with role-based access control:

- **RIDER** - Can book rides and track drivers
- **DRIVER** - Can accept rides and update location
- **ADMIN** - Can view analytics and manage system

### Login Flow
1. User enters email and password
2. Backend validates credentials
3. JWT token returned and stored in localStorage
4. WebSocket connection established
5. User redirected to role-specific dashboard

### Registration Flow
1. User fills registration form
2. Selects role (RIDER/DRIVER)
3. Drivers provide vehicle information
4. Account created and auto-logged in
5. Redirected to dashboard

## 🗺️ Map Integration

Uses OpenStreetMap via react-leaflet with custom markers:

- 📍 **Pickup** - Green marker with location pin
- 🏁 **Destination** - Red marker with finish flag
- 🚗 **Driver** - Blue marker with car icon
- 👤 **Rider** - Yellow marker with person icon

### Features
- Auto-fit bounds to show all markers
- Route polylines between locations
- Real-time marker updates
- Custom marker styling with emojis

## 🔌 WebSocket Events

### Rider Events
```typescript
// Listen for driver matched
socketService.onDriverMatched((data) => {
  console.log('Driver assigned:', data);
});

// Listen for location updates
socketService.onDriverLocationUpdate((data) => {
  console.log('Driver location:', data.location);
});

// Listen for trip events
socketService.onTripStarted((data) => {...});
socketService.onTripEnded((data) => {...});
```

### Driver Events
```typescript
// Listen for ride requests
socketService.onRideRequested((data) => {
  console.log('New ride:', data.ride);
});

// Send location updates
socketService.sendDriverLocation(driverId, location, rideId);
```

## 🎨 Styling

The app uses custom CSS with:

- Gradient backgrounds
- Smooth animations
- Responsive design
- Mobile-first approach
- Hover effects
- Loading states

### Color Scheme
- Primary: `#667eea` → `#764ba2` (Purple gradient)
- Success: `#28a745` (Green)
- Danger: `#dc3545` (Red)
- Warning: `#ffc107` (Yellow)

## 📱 Responsive Design

The app is fully responsive and works on:

- 📱 Mobile phones (320px+)
- 📱 Tablets (768px+)
- 💻 Laptops (1024px+)
- 🖥️ Desktops (1440px+)

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm test -- --coverage
```

## 🐛 Troubleshooting

### Issue: "API connection failed"
**Solution:** Ensure backend is running on `http://localhost:3000`

### Issue: "Location not working"
**Solution:** Allow location permissions in browser settings

### Issue: "WebSocket not connecting"
**Solution:** Check if backend WebSocket server is running

### Issue: "Map not loading"
**Solution:** Check internet connection for map tiles

### Issue: "Build errors"
**Solution:** 
```bash
rm -rf node_modules package-lock.json
npm install
npm start
```

## 🔒 Environment Variables

Create a `.env` file:

```env
# Backend API URL
REACT_APP_API_URL=http://localhost:3000/v1

# WebSocket URL
REACT_APP_SOCKET_URL=http://localhost:3000

# Optional: Map provider
REACT_APP_MAP_PROVIDER=openstreetmap
```

## 📝 Available Scripts

- `npm start` - Start development server
- `npm test` - Run tests
- `npm run build` - Create production build
- `npm run eject` - Eject from Create React App

## 🚀 Deployment

### Netlify
```bash
npm run build
# Deploy 'build' folder to Netlify
```

### Vercel
```bash
npm run build
# Deploy 'build' folder to Vercel
```

### Docker
```bash
# Build Docker image
docker build -t rider-frontend .

# Run container
docker run -p 3001:3001 rider-frontend
```

## 📄 License

This project is part of the Rider ride-hailing platform.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📞 Support

For issues or questions, please contact the development team.

---

Built with ❤️ using React and TypeScript
