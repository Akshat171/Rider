require('dotenv').config();
const redisClient = require('./src/config/redis');
const { DriverStatus, CacheKeys } = require('./src/config/constants');

async function testRedisDriver() {
  try {
    const driverId = 'de366277-d783-48ab-95b4-ffc6a8ca4d2d'; // From database
    const location = {
      latitude: 28.6139,
      longitude: 77.2090
    };

    console.log('🧪 Testing Redis driver setup...');
    console.log('Driver ID:', driverId);

    // Add driver to geospatial index
    await redisClient.geoAdd(
      'drivers:locations:geo',
      parseFloat(location.longitude),
      parseFloat(location.latitude),
      driverId
    );
    console.log('✅ Added driver to geospatial index');

    // Set driver status to ONLINE
    await redisClient.set(
      `driver:status:${driverId}`,
      DriverStatus.ONLINE,
      60
    );
    console.log('✅ Set driver status to ONLINE');

    // Store location data
    await redisClient.setJSON(
      `driver:location:${driverId}`,
      {
        ...location,
        timestamp: new Date().toISOString()
      },
      60
    );
    console.log('✅ Stored driver location');

    // Test geospatial query
    const nearbyDrivers = await redisClient.geoRadiusWithDist(
      'drivers:locations:geo',
      parseFloat(location.longitude),
      parseFloat(location.latitude),
      10,
      'km'
    );

    console.log('\n🔍 Drivers found within 10km:', nearbyDrivers);

    // Check driver status
    const status = await redisClient.get(`driver:status:${driverId}`);
    console.log('📊 Driver status:', status);

    console.log('\n✅ Test completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

testRedisDriver();
