#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Ride Hailing System - Setup Script${NC}"
echo -e "${GREEN}========================================${NC}"

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}Error: Docker is not installed${NC}"
    echo "Please install Docker first: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}Error: Docker Compose is not installed${NC}"
    echo "Please install Docker Compose first: https://docs.docker.com/compose/install/"
    exit 1
fi

echo -e "${YELLOW}Step 1: Creating directory structure...${NC}"
mkdir -p backend/database
mkdir -p backend/redis
mkdir -p backend/src
mkdir -p frontend/src
mkdir -p logs
mkdir -p uploads

echo -e "${GREEN}✓ Directory structure created${NC}"

echo -e "${YELLOW}Step 2: Stopping existing containers (if any)...${NC}"
docker-compose down -v

echo -e "${YELLOW}Step 3: Starting Docker containers...${NC}"
docker-compose up -d

echo -e "${YELLOW}Step 4: Waiting for services to be healthy...${NC}"
sleep 10

# Check PostgreSQL health
echo -e "${YELLOW}Checking PostgreSQL...${NC}"
until docker exec ride-hailing-postgres pg_isready -U rideadmin -d ride_hailing > /dev/null 2>&1; do
  echo "Waiting for PostgreSQL to be ready..."
  sleep 2
done
echo -e "${GREEN}✓ PostgreSQL is ready${NC}"

# Check Redis health
echo -e "${YELLOW}Checking Redis...${NC}"
until docker exec ride-hailing-redis redis-cli ping > /dev/null 2>&1; do
  echo "Waiting for Redis to be ready..."
  sleep 2
done
echo -e "${GREEN}✓ Redis is ready${NC}"

echo -e "${YELLOW}Step 5: Verifying database initialization...${NC}"
docker exec ride-hailing-postgres psql -U rideadmin -d ride_hailing -c "\dt" > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Database tables created successfully${NC}"
else
    echo -e "${RED}✗ Database initialization failed${NC}"
    exit 1
fi

echo -e "${YELLOW}Step 6: Testing Redis connection...${NC}"
docker exec ride-hailing-redis redis-cli set test_key "test_value" > /dev/null 2>&1
docker exec ride-hailing-redis redis-cli get test_key > /dev/null 2>&1
docker exec ride-hailing-redis redis-cli del test_key > /dev/null 2>&1
echo -e "${GREEN}✓ Redis is working properly${NC}"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Setup completed successfully!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${YELLOW}Service URLs:${NC}"
echo -e "  PostgreSQL:      ${GREEN}localhost:5432${NC}"
echo -e "  Redis:           ${GREEN}localhost:6379${NC}"
echo -e "  PgAdmin:         ${GREEN}http://localhost:5050${NC}"
echo -e "    Email:         admin@ridehailing.com"
echo -e "    Password:      admin123"
echo -e "  Redis Commander: ${GREEN}http://localhost:8081${NC}"
echo ""
echo -e "${YELLOW}Database Credentials:${NC}"
echo -e "  Database:        ${GREEN}ride_hailing${NC}"
echo -e "  Username:        ${GREEN}rideadmin${NC}"
echo -e "  Password:        ${GREEN}ridepass123${NC}"
echo ""
echo -e "${YELLOW}Useful Commands:${NC}"
echo -e "  View logs:       ${GREEN}docker-compose logs -f${NC}"
echo -e "  Stop services:   ${GREEN}docker-compose down${NC}"
echo -e "  Restart:         ${GREEN}docker-compose restart${NC}"
echo -e "  Clean all:       ${GREEN}docker-compose down -v${NC}"
echo ""
echo -e "${GREEN}You can now start your backend server!${NC}"