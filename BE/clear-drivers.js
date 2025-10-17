#!/usr/bin/env node

/**
 * Delete all drivers from the database
 * 
 * Usage: node clear-drivers.js
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'ride_sharing',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD
});

async function clearDrivers() {
  const client = await pool.connect();
  
  try {
    console.log('🗑️  Starting driver deletion process...\n');

    // Start transaction
    await client.query('BEGIN');

    // 1. Count current data
    const beforeCounts = await client.query(`
      SELECT 
        (SELECT COUNT(*) FROM drivers) as drivers,
        (SELECT COUNT(*) FROM driver_locations) as locations,
        (SELECT COUNT(*) FROM rides WHERE driver_id IS NOT NULL) as rides_with_drivers,
        (SELECT COUNT(*) FROM trips) as trips,
        (SELECT COUNT(*) FROM users WHERE role = 'DRIVER') as driver_users
    `);

    console.log('📊 Current database state:');
    console.log(`   - Drivers: ${beforeCounts.rows[0].drivers}`);
    console.log(`   - Driver locations: ${beforeCounts.rows[0].locations}`);
    console.log(`   - Rides with drivers: ${beforeCounts.rows[0].rides_with_drivers}`);
    console.log(`   - Trips: ${beforeCounts.rows[0].trips}`);
    console.log(`   - Driver user accounts: ${beforeCounts.rows[0].driver_users}\n`);

    // 2. Delete payments related to trips with drivers
    console.log('🗑️  Deleting payments...');
    const deletePayments = await client.query(`
      DELETE FROM payments
      WHERE trip_id IN (
        SELECT id FROM trips WHERE driver_id IS NOT NULL
      )
    `);
    console.log(`   ✅ Deleted ${deletePayments.rowCount} payments\n`);

    // 3. Delete trips
    console.log('🗑️  Deleting trips...');
    const deleteTrips = await client.query('DELETE FROM trips WHERE driver_id IS NOT NULL');
    console.log(`   ✅ Deleted ${deleteTrips.rowCount} trips\n`);

    // 4. Clear driver assignments from rides
    console.log('🗑️  Clearing driver assignments from rides...');
    const updateRides = await client.query('UPDATE rides SET driver_id = NULL WHERE driver_id IS NOT NULL');
    console.log(`   ✅ Updated ${updateRides.rowCount} rides\n`);

    // 5. Delete driver location history
    console.log('🗑️  Deleting driver location history...');
    const deleteLocations = await client.query('DELETE FROM driver_locations');
    console.log(`   ✅ Deleted ${deleteLocations.rowCount} location records\n`);

    // 6. Delete drivers
    console.log('🗑️  Deleting drivers...');
    const deleteDrivers = await client.query('DELETE FROM drivers');
    console.log(`   ✅ Deleted ${deleteDrivers.rowCount} drivers\n`);

    // 7. Optionally delete driver user accounts
    // Uncomment the next lines if you want to delete user accounts too
    /*
    console.log('🗑️  Deleting driver user accounts...');
    const deleteUsers = await client.query("DELETE FROM users WHERE role = 'DRIVER'");
    console.log(`   ✅ Deleted ${deleteUsers.rowCount} driver user accounts\n`);
    */

    // Commit transaction
    await client.query('COMMIT');

    // Verify deletion
    const afterCounts = await client.query(`
      SELECT 
        (SELECT COUNT(*) FROM drivers) as drivers,
        (SELECT COUNT(*) FROM driver_locations) as locations,
        (SELECT COUNT(*) FROM rides WHERE driver_id IS NOT NULL) as rides_with_drivers,
        (SELECT COUNT(*) FROM trips) as trips
    `);

    console.log('✅ Deletion complete!\n');
    console.log('📊 Final database state:');
    console.log(`   - Drivers: ${afterCounts.rows[0].drivers}`);
    console.log(`   - Driver locations: ${afterCounts.rows[0].locations}`);
    console.log(`   - Rides with drivers: ${afterCounts.rows[0].rides_with_drivers}`);
    console.log(`   - Trips: ${afterCounts.rows[0].trips}\n`);

    console.log('🎉 All drivers have been deleted successfully!');
    console.log('💡 You can now create new drivers using: node create-test-user.js\n');

  } catch (error) {
    // Rollback on error
    await client.query('ROLLBACK');
    console.error('❌ Error deleting drivers:', error.message);
    console.error('💡 Transaction rolled back - no data was deleted\n');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run the deletion
clearDrivers().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

