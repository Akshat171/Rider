#!/bin/bash

echo "🔧 Creating .env files for Rider app..."

# Create Frontend .env
cat > /Users/akshat/Desktop/Rider/frontend/.env << 'EOF'
# API Configuration
REACT_APP_API_URL=http://localhost:3000

# Stripe Configuration
# REPLACE THIS WITH YOUR ACTUAL STRIPE PUBLISHABLE KEY
# Get it from: https://dashboard.stripe.com/test/apikeys
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY_HERE
EOF

echo "✅ Created frontend/.env"

# Create Backend .env
cat > /Users/akshat/Desktop/Rider/BE/.env << 'EOF'
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ride_sharing
DB_USER=postgres
DB_PASSWORD=your_password

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379

# Geocoding Service
MAPBOX_ACCESS_TOKEN=your_mapbox_token
GOOGLE_MAPS_API_KEY=your_google_maps_api_key

# Stripe Configuration
# REPLACE THESE WITH YOUR ACTUAL STRIPE KEYS
# Get them from: https://dashboard.stripe.com/test/apikeys
STRIPE_SECRET_KEY=sk_test_YOUR_KEY_HERE
STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY_HERE
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
EOF

echo "✅ Created BE/.env"
echo ""
echo "⚠️  IMPORTANT: You must replace the placeholder Stripe keys!"
echo ""
echo "1. Go to: https://dashboard.stripe.com/test/apikeys"
echo "2. Copy your Publishable key (pk_test_...)"
echo "3. Copy your Secret key (sk_test_...)"
echo "4. Edit frontend/.env and replace REACT_APP_STRIPE_PUBLISHABLE_KEY"
echo "5. Edit BE/.env and replace STRIPE_SECRET_KEY"
echo "6. Restart both servers!"
echo ""
echo "Done! ✨"

