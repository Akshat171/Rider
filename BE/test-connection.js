// Test Database and Redis Connection
require('dotenv').config();
const { Pool } = require('pg');
const Redis = require('ioredis');

// PostgreSQL Connection
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'ride_hailing',
  user: process.env.DB_USER || 'rideadmin',
  password: process.env.DB_PASSWORD || 'ridepass123',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Redis Connection
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || '',
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

// Test PostgreSQL
async function testPostgreSQL() {
  console.log('\n🔍 Testing PostgreSQL Connection...');
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW(), version()');
    console.log('✅ PostgreSQL Connected Successfully!');
    console.log('   Current Time:', result.rows[0].now);
    console.log('   Version:', result.rows[0].version.split(' ')[0] + ' ' + result.rows[0].version.split(' ')[1]);
    
    // Test PostGIS extension
    const postgisResult = await client.query('SELECT PostGIS_Version()');
    console.log('   PostGIS Version:', postgisResult.rows[0].postgis_version);
    
    // Count tables
    const tablesResult = await client.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    console.log('   Tables Created:', tablesResult.rows[0].count);
    
    // List tables
    const tablesList = await client.query(`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      ORDER BY tablename
    `);
    console.log('   Tables:', tablesList.rows.map(r => r.tablename).join(', '));
    
    client.release();
  } catch (err) {
    console.error('❌ PostgreSQL Connection Failed:', err.message);
    process.exit(1);
  }
}

// Test Redis
async function testRedis() {
  console.log('\n🔍 Testing Redis Connection...');
  try {
    // Ping test
    const pong = await redis.ping();
    console.log('✅ Redis Connected Successfully!');
    console.log('   Ping Response:', pong);
    
    // Info test
    const info = await redis.info('server');
    const version = info.match(/redis_version:(.*)/)[1];
    console.log('   Redis Version:', version);
    
    // Set/Get test
    await redis.set('test_key', 'Hello from Ride Hailing System');
    const value = await redis.get('test_key');
    console.log('   Set/Get Test:', value);
    
    // Geospatial test
    await redis.geoadd('drivers:locations', 75.7873, 26.9124, 'driver1');
    await redis.geoadd('drivers:locations', 75.7900, 26.9200, 'driver2');
    const nearby = await redis.georadius('drivers:locations', 75.7873, 26.9124, 5, 'km', 'WITHDIST');
    console.log('   Geospatial Test:', nearby.length, 'drivers found within 5km');
    
    // Clean up test data
    await redis.del('test_key', 'drivers:locations');
    
    // Memory usage
    const memoryInfo = await redis.info('memory');
    const usedMemory = memoryInfo.match(/used_memory_human:(.*)/)[1];
    console.log('   Memory Usage:', usedMemory);
    
  } catch (err) {
    console.error('❌ Redis Connection Failed:', err.message);
    process.exit(1);
  }
}

// Test Database Schema
async function testSchema() {
  console.log('\n🔍 Testing Database Schema...');
  try {
    const client = await pool.connect();
    
    // Check for required tables
    const requiredTables = [
      'users', 'drivers', 'driver_locations', 'rides', 
      'trips', 'payments', 'notifications', 'surge_zones'
    ];
    
    for (const table of requiredTables) {
      const result = await client.query(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = $1
        )`,
        [table]
      );
      
      if (result.rows[0].exists) {
        // Get row count
        const countResult = await client.query(`SELECT COUNT(*) FROM ${table}`);
        console.log(`   ✅ ${table}: ${countResult.rows[0].count} rows`);
      } else {
        console.log(`   ❌ ${table}: Missing`);
      }
    }
    
    // Check indexes
    const indexResult = await client.query(`
      SELECT 
        schemaname,
        tablename,
        indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
      ORDER BY tablename, indexname
    `);
    console.log(`   📊 Total Indexes: ${indexResult.rows.length}`);
    
    client.release();
  } catch (err) {
    console.error('❌ Schema Test Failed:', err.message);
  }
}

// Test Performance
async function testPerformance() {
  console.log('\n🔍 Testing Performance...');
  try {
    // PostgreSQL query performance
    const pgStart = Date.now();
    const client = await pool.connect();
    await client.query('SELECT * FROM drivers LIMIT 10');
    client.release();
    const pgTime = Date.now() - pgStart;
    console.log(`   PostgreSQL Query Time: ${pgTime}ms`);
    
    // Redis performance
    const redisStart = Date.now();
    await redis.set('perf_test', 'test_value');
    await redis.get('perf_test');
    await redis.del('perf_test');
    const redisTime = Date.now() - redisStart;
    console.log(`   Redis Operation Time: ${redisTime}ms`);
    
    // Connection pool status
    console.log('   PostgreSQL Pool - Total:', pool.totalCount, 'Idle:', pool.idleCount, 'Waiting:', pool.waitingCount);
    
  } catch (err) {
    console.error('❌ Performance Test Failed:', err.message);
  }
}

// Main execution
async function main() {
  console.log('═══════════════════════════════════════');
  console.log('🚗 Ride Hailing System - Connection Test');
  console.log('═══════════════════════════════════════');
  
  await testPostgreSQL();
  await testRedis();
  await testSchema();
  await testPerformance();
  
  console.log('\n═══════════════════════════════════════');
  console.log('✅ All Tests Completed Successfully!');
  console.log('═══════════════════════════════════════\n');
  
  // Cleanup
  await pool.end();
  await redis.quit();
  process.exit(0);
}

// Run tests
main().catch((err) => {
  console.error('\n❌ Test Suite Failed:', err);
  process.exit(1);
});