require('dotenv').config();
const db = require('./src/config/database');

const rideId = '929478e9-c6da-47f9-a930-c4b8ea8d8c9f';

async function checkRide() {
  try {
    const result = await db.query('SELECT id, status, driver_id, driver_assigned_at, driver_arrived_at, version FROM rides WHERE id = $1', [rideId]);

    if (result.rows.length === 0) {
      console.log('❌ Ride not found');
    } else {
      console.log('✅ Ride found:');
      console.log(result.rows[0]);
    }

    await db.close();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkRide();
