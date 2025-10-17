const bcrypt = require('bcrypt');
const { Pool } = require('pg');

require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'rider_app',
});

async function createTestUsers() {
  try {
    const password = 'password123';
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create test rider
    const riderResult = await pool.query(
      `INSERT INTO users (email, phone, password_hash, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role`,
      ['rider@test.com', '+1234567890', hashedPassword, 'Test', 'Rider', 'RIDER']
    );

    // Create test driver
    const driverResult = await pool.query(
      `INSERT INTO users (email, phone, password_hash, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role`,
      ['driver@test.com', '+9876543210', hashedPassword, 'Test', 'Driver', 'DRIVER']
    );

    // If driver was created, add driver profile
    if (driverResult.rows.length > 0) {
      await pool.query(
        `INSERT INTO drivers (user_id, license_number, vehicle_tier, vehicle_make, vehicle_model, vehicle_year, vehicle_plate, status, is_verified)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (user_id) DO UPDATE SET is_verified = $9`,
        [driverResult.rows[0].id, 'DL12345', 'ECONOMY', 'Toyota', 'Camry', 2020, 'ABC-1234', 'OFFLINE', true]
      );
    }

    console.log('✅ Test users created successfully!');
    console.log('\nRider Account:');
    console.log('  Email: rider@test.com');
    console.log('  Password: password123');
    console.log('\nDriver Account:');
    console.log('  Email: driver@test.com');
    console.log('  Password: password123');

    if (riderResult.rows.length === 0 && driverResult.rows.length === 0) {
      console.log('\n⚠️  Users already exist');
    }

  } catch (error) {
    console.error('Error creating test users:', error);
  } finally {
    await pool.end();
  }
}

createTestUsers();
