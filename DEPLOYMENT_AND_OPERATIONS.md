# 🚀 Deployment & Operations Guide

## Table of Contents

1. [Local Development Setup](#local-development-setup)
2. [Production Deployment](#production-deployment)
3. [Monitoring & Logging](#monitoring--logging)
4. [Troubleshooting](#troubleshooting)
5. [Performance Tuning](#performance-tuning)
6. [Security Checklist](#security-checklist)
7. [Backup & Recovery](#backup--recovery)
8. [Scaling Strategies](#scaling-strategies)

---

## Local Development Setup

### Prerequisites

```bash
# Required software:
- Node.js >= 18.0.0
- PostgreSQL >= 14.0
- Redis >= 7.0
- npm or yarn
```

### Step-by-Step Setup

#### 1. Clone and Install Dependencies

```bash
# Clone repository
git clone <your-repo>
cd Rider

# Install backend dependencies
cd BE
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

#### 2. Database Setup

```bash
# Start PostgreSQL
brew services start postgresql  # macOS
# or
sudo systemctl start postgresql  # Linux

# Create database
createdb ride_sharing

# Run migrations
psql -d ride_sharing -f database/init.sql

# Verify tables created
psql -d ride_sharing -c "\dt"
```

#### 3. Redis Setup

```bash
# Start Redis
brew services start redis  # macOS
# or
sudo systemctl start redis  # Linux

# Verify Redis is running
redis-cli ping
# Should return: PONG
```

#### 4. Environment Configuration

**Backend `.env`:**
```bash
# Server
PORT=3000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ride_sharing
DB_USER=postgres
DB_PASSWORD=your_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT
JWT_SECRET=your-development-secret-key
JWT_EXPIRES_IN=7d

# Stripe (Test Keys)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Mapbox
MAPBOX_ACCESS_TOKEN=pk.ey...
```

**Frontend `.env`:**
```bash
# API
REACT_APP_API_URL=http://localhost:3000/v1

# Stripe
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

#### 5. Start Development Servers

```bash
# Terminal 1 - Backend
cd BE
npm run dev
# Server starts on http://localhost:3000

# Terminal 2 - Frontend
cd frontend
npm start
# App opens on http://localhost:3001

# Terminal 3 - Redis (if not running as service)
redis-server
```

#### 6. Create Test Data

```bash
# Run test script
cd BE
node create-test-user.js

# This creates:
# - Test rider: rider@test.com / password123
# - Test driver: driver@test.com / password123
# - Test admin: admin@test.com / password123
```

#### 7. Verify Setup

```bash
# Test backend health
curl http://localhost:3000/v1/health

# Expected response:
{
  "success": true,
  "message": "Server is running",
  "timestamp": "2025-10-16T..."
}

# Test authentication
curl -X POST http://localhost:3000/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"rider@test.com","password":"password123"}'

# Should return JWT token
```

---

## Production Deployment

### Deployment Architecture

```
┌─────────────────────────────────────────────────────┐
│                  PRODUCTION SETUP                    │
└─────────────────────────────────────────────────────┘

                    Internet
                       │
                       ▼
                ┌──────────────┐
                │  Cloudflare  │
                │  (CDN + SSL) │
                └──────┬───────┘
                       │
                       ▼
                ┌──────────────┐
                │   Nginx      │
                │ Load Balancer│
                └──────┬───────┘
                       │
         ┌─────────────┼─────────────┐
         │             │             │
         ▼             ▼             ▼
    ┌────────┐   ┌────────┐   ┌────────┐
    │ App 1  │   │ App 2  │   │ App 3  │
    │ Node.js│   │ Node.js│   │ Node.js│
    │ PM2    │   │ PM2    │   │ PM2    │
    └────┬───┘   └────┬───┘   └────┬───┘
         │            │            │
         └────────────┼────────────┘
                      │
         ┌────────────┼────────────┐
         │            │            │
         ▼            ▼            ▼
    ┌─────────┐  ┌────────┐  ┌─────────┐
    │PostgreSQL│  │ Redis  │  │ External│
    │ Primary  │  │Cluster │  │   APIs  │
    └────┬────┘  └────────┘  └─────────┘
         │
         ▼
    ┌─────────┐
    │PostgreSQL│
    │ Replica  │
    └─────────┘
```

### 1. Server Setup (Ubuntu 22.04 LTS)

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Install Redis
sudo apt install -y redis-server

# Install Nginx
sudo apt install -y nginx

# Install PM2 (Process Manager)
sudo npm install -g pm2

# Install certbot (for SSL)
sudo apt install -y certbot python3-certbot-nginx
```

### 2. Database Configuration

```bash
# PostgreSQL production setup
sudo -u postgres psql

# Create production database
CREATE DATABASE ride_sharing_prod;

# Create application user
CREATE USER app_user WITH ENCRYPTED PASSWORD 'strong_password_here';

# Grant privileges
GRANT ALL PRIVILEGES ON DATABASE ride_sharing_prod TO app_user;

# Enable required extensions
\c ride_sharing_prod
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

# Import schema
\i /path/to/database/init.sql

# Configure PostgreSQL for production
sudo nano /etc/postgresql/14/main/postgresql.conf

# Recommended settings:
max_connections = 200
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 1MB
min_wal_size = 1GB
max_wal_size = 4GB

# Restart PostgreSQL
sudo systemctl restart postgresql
```

### 3. Redis Configuration

```bash
# Configure Redis for production
sudo nano /etc/redis/redis.conf

# Key settings:
maxmemory 512mb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000
appendonly yes
appendfilename "appendonly.aof"

# Set password
requirepass your_strong_redis_password

# Restart Redis
sudo systemctl restart redis
```

### 4. Application Deployment

```bash
# Create app directory
sudo mkdir -p /var/www/rider-app
sudo chown $USER:$USER /var/www/rider-app

# Clone repository
cd /var/www/rider-app
git clone <your-repo> .

# Install dependencies
cd BE
npm ci --production

cd ../frontend
npm ci --production

# Build frontend
npm run build
# Creates optimized production build in /build
```

### 5. PM2 Configuration

```bash
# Create PM2 ecosystem file
cd /var/www/rider-app/BE
nano ecosystem.config.js
```

```javascript
module.exports = {
  apps: [
    {
      name: 'rider-backend',
      script: 'src/server.js',
      instances: 'max',  // Use all CPU cores
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: '/var/log/pm2/rider-backend-error.log',
      out_file: '/var/log/pm2/rider-backend-out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      max_memory_restart: '500M',
      autorestart: true,
      watch: false,
      
      // Advanced features
      min_uptime: '10s',
      max_restarts: 10,
      restart_delay: 4000,
      
      // Graceful shutdown
      kill_timeout: 5000,
      listen_timeout: 3000,
      shutdown_with_message: true
    }
  ]
};
```

```bash
# Start application with PM2
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
# Follow the instructions shown

# Monitor application
pm2 monit

# View logs
pm2 logs rider-backend

# Restart application
pm2 restart rider-backend

# Stop application
pm2 stop rider-backend
```

### 6. Nginx Configuration

```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/rider-app
```

```nginx
# Upstream backend servers
upstream backend {
    least_conn;  # Load balancing method
    server localhost:3000;
    # Add more servers if running multiple instances
    # server localhost:3001;
    # server localhost:3002;
    
    keepalive 64;
}

# HTTP to HTTPS redirect
server {
    listen 80;
    listen [::]:80;
    server_name yourdomain.com www.yourdomain.com;
    
    # Certbot ACME challenge
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    
    location / {
        return 301 https://$server_name$request_uri;
    }
}

# HTTPS server
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;
    
    # SSL certificates (managed by Certbot)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    
    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
    
    # Client body size limit
    client_max_body_size 10M;
    
    # Frontend (React app)
    location / {
        root /var/www/rider-app/frontend/build;
        try_files $uri $uri/ /index.html;
        
        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }
    
    # Backend API
    location /v1 {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        
        # Headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # Buffering
        proxy_buffering off;
        proxy_cache_bypass $http_upgrade;
    }
    
    # WebSocket support
    location /socket.io {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        
        # WebSocket timeout
        proxy_read_timeout 86400;
    }
    
    # Health check endpoint
    location /health {
        proxy_pass http://backend/v1/health;
        access_log off;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/rider-app /etc/nginx/sites-enabled/

# Test Nginx configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### 7. SSL Certificate Setup

```bash
# Install SSL certificate with Certbot
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Follow prompts to complete setup

# Auto-renewal (Certbot sets this up automatically)
sudo certbot renew --dry-run

# Certbot adds cron job to /etc/cron.d/certbot
```

### 8. Firewall Configuration

```bash
# Configure UFW firewall
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable

# Verify status
sudo ufw status
```

---

## Monitoring & Logging

### 1. Application Logging

```javascript
// Using Winston for structured logging
const winston = require('winston');
const path = require('path');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: 'rider-backend' },
  transports: [
    // Error logs
    new winston.transports.File({
      filename: path.join('/var/log/rider-app', 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    
    // Combined logs
    new winston.transports.File({
      filename: path.join('/var/log/rider-app', 'combined.log'),
      maxsize: 5242880,
      maxFiles: 10
    }),
    
    // Console (development)
    ...(process.env.NODE_ENV !== 'production'
      ? [new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        })]
      : []
    )
  ]
});

module.exports = logger;
```

### 2. PM2 Monitoring

```bash
# Real-time monitoring
pm2 monit

# CPU and Memory usage
pm2 list

# Detailed info
pm2 info rider-backend

# View logs
pm2 logs rider-backend --lines 100

# Log rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

### 3. Database Monitoring

```sql
-- Active queries
SELECT 
  pid,
  now() - pg_stat_activity.query_start AS duration,
  query,
  state
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY duration DESC;

-- Slow queries
SELECT 
  query,
  calls,
  total_time,
  mean_time,
  max_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;

-- Database size
SELECT 
  pg_database.datname,
  pg_size_pretty(pg_database_size(pg_database.datname)) AS size
FROM pg_database;

-- Table sizes
SELECT 
  relname AS table_name,
  pg_size_pretty(pg_total_relation_size(relid)) AS total_size
FROM pg_catalog.pg_statio_user_tables
ORDER BY pg_total_relation_size(relid) DESC;
```

### 4. Redis Monitoring

```bash
# Connect to Redis CLI
redis-cli -a your_password

# Monitor commands in real-time
MONITOR

# Get info
INFO

# Memory usage
INFO memory

# Check connected clients
CLIENT LIST

# Get slow log
SLOWLOG GET 10
```

### 5. Setup Prometheus & Grafana (Optional)

```bash
# Install Prometheus
cd /opt
sudo wget https://github.com/prometheus/prometheus/releases/download/v2.40.0/prometheus-2.40.0.linux-amd64.tar.gz
sudo tar xvfz prometheus-*.tar.gz
cd prometheus-*

# Create Prometheus config
sudo nano prometheus.yml
```

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'rider-backend'
    static_configs:
      - targets: ['localhost:3000']
  
  - job_name: 'postgres'
    static_configs:
      - targets: ['localhost:9187']
  
  - job_name: 'redis'
    static_configs:
      - targets: ['localhost:9121']
```

---

## Troubleshooting

### Common Issues & Solutions

#### 1. Backend Won't Start

```bash
# Check if port is already in use
sudo lsof -i :3000

# Check PM2 logs
pm2 logs rider-backend --err

# Check environment variables
pm2 env rider-backend

# Restart with fresh logs
pm2 delete rider-backend
pm2 start ecosystem.config.js
```

#### 2. Database Connection Issues

```bash
# Test connection
psql -h localhost -U app_user -d ride_sharing_prod

# Check PostgreSQL is running
sudo systemctl status postgresql

# Check connection settings
sudo nano /etc/postgresql/14/main/pg_hba.conf

# Reload PostgreSQL
sudo systemctl reload postgresql

# Check logs
sudo tail -f /var/log/postgresql/postgresql-14-main.log
```

#### 3. Redis Connection Issues

```bash
# Test connection
redis-cli -a your_password ping

# Check if Redis is running
sudo systemctl status redis

# Check Redis logs
sudo tail -f /var/log/redis/redis-server.log

# Restart Redis
sudo systemctl restart redis
```

#### 4. WebSocket Not Connecting

```bash
# Check Nginx configuration
sudo nginx -t

# Check WebSocket proxy settings in Nginx
sudo nano /etc/nginx/sites-available/rider-app

# Ensure these headers are set:
# proxy_http_version 1.1;
# proxy_set_header Upgrade $http_upgrade;
# proxy_set_header Connection "upgrade";

# Reload Nginx
sudo systemctl reload nginx

# Test WebSocket from browser console:
# const socket = io('https://yourdomain.com');
# socket.on('connect', () => console.log('Connected!'));
```

#### 5. High Memory Usage

```bash
# Check PM2 processes
pm2 list

# Restart if over limit
pm2 restart rider-backend

# Check for memory leaks
pm2 monit

# Analyze heap
node --inspect src/server.js
# Then use Chrome DevTools

# Adjust PM2 max memory
pm2 restart rider-backend --max-memory-restart 500M
```

#### 6. Stripe Webhooks Not Working

```bash
# Check webhook endpoint
curl https://yourdomain.com/v1/payments/webhook

# Verify webhook secret in .env
grep STRIPE_WEBHOOK_SECRET .env

# Check Stripe dashboard logs
# https://dashboard.stripe.com/webhooks

# Test webhook locally with Stripe CLI
stripe listen --forward-to localhost:3000/v1/payments/webhook
```

---

## Performance Tuning

### 1. Database Optimization

```sql
-- Add missing indexes
CREATE INDEX CONCURRENTLY idx_rides_status_created
ON rides(status, created_at DESC);

CREATE INDEX CONCURRENTLY idx_trips_ride_id
ON trips(ride_id);

-- Analyze tables
ANALYZE rides;
ANALYZE trips;
ANALYZE users;

-- Vacuum to reclaim space
VACUUM ANALYZE;

-- Connection pooling in app
-- Already using pg Pool with max: 20 connections
```

### 2. Redis Optimization

```bash
# Monitor slow commands
redis-cli --latency

# Check memory usage
redis-cli info memory

# Set maxmemory policy
redis-cli CONFIG SET maxmemory-policy allkeys-lru

# Enable RDB + AOF persistence
redis-cli CONFIG SET save "900 1 300 10 60 10000"
redis-cli CONFIG SET appendonly yes
```

### 3. Node.js Optimization

```javascript
// Enable compression
const compression = require('compression');
app.use(compression());

// Increase event loop timeout
process.env.UV_THREADPOOL_SIZE = 128;

// Use --max-old-space-size for large apps
// In PM2 ecosystem.config.js:
node_args: '--max-old-space-size=1024'
```

### 4. Nginx Caching

```nginx
# Add to Nginx config
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=api_cache:10m max_size=100m inactive=60m;

location /v1/geocoding {
    proxy_cache api_cache;
    proxy_cache_valid 200 5m;
    proxy_cache_key "$request_uri";
    add_header X-Cache-Status $upstream_cache_status;
    
    proxy_pass http://backend;
}
```

---

## Security Checklist

### Production Security Measures

```markdown
- [ ] **Environment Variables**: All secrets in .env, not committed
- [ ] **HTTPS Only**: SSL certificates installed and enforced
- [ ] **Database**: Strong passwords, limited access
- [ ] **Redis**: Password protected, bind to localhost
- [ ] **Rate Limiting**: Enabled on all endpoints
- [ ] **CORS**: Configured for specific origins only
- [ ] **Helmet.js**: Security headers enabled
- [ ] **SQL Injection**: Using parameterized queries
- [ ] **XSS Protection**: Input sanitization enabled
- [ ] **CSRF Tokens**: Implemented for state-changing operations
- [ ] **JWT Secrets**: Strong, rotated regularly
- [ ] **File Uploads**: Validated and size-limited
- [ ] **Logging**: No sensitive data logged
- [ ] **Dependencies**: Regularly updated (npm audit)
- [ ] **Firewall**: Only necessary ports open
- [ ] **Backups**: Automated daily backups
- [ ] **Monitoring**: Alerts for suspicious activity
- [ ] **Error Messages**: Generic messages to users
- [ ] **API Keys**: Stripe keys secured, rotated
```

---

This deployment guide covers everything needed to run your ride-sharing platform in production! 🚀

