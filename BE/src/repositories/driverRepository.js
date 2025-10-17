const db = require('../config/database');
const { formatLocationForDB, parsePoint } = require('../utils/helpers');
const { DriverStatus } = require('../config/constants');

class DriverRepository {
  async findById(driverId) {
    const query = `
      SELECT d.*,
             ST_X(d.current_location::geometry) as current_lng,
             ST_Y(d.current_location::geometry) as current_lat,
             u.first_name, u.last_name, u.phone, u.email
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      WHERE d.id = $1
    `;

    const result = await db.query(query, [driverId]);
    return result.rows[0] ? this.formatDriver(result.rows[0]) : null;
  }

  async findByUserId(userId) {
    const query = `
      SELECT d.*,
             ST_X(d.current_location::geometry) as current_lng,
             ST_Y(d.current_location::geometry) as current_lat
      FROM drivers d
      WHERE d.user_id = $1
    `;

    const result = await db.query(query, [userId]);
    return result.rows[0] ? this.formatDriver(result.rows[0]) : null;
  }

  async updateLocation(driverId, location) {
    const query = `
      UPDATE drivers
      SET current_location = ${formatLocationForDB(location.latitude, location.longitude)},
          last_location_update = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;

    const result = await db.query(query, [driverId]);
    return this.formatDriver(result.rows[0]);
  }

  async insertLocationHistory(driverId, locationData) {
    const { location, speed, heading, accuracy } = locationData;
    
    const query = `
      INSERT INTO driver_locations (driver_id, location, speed, heading, accuracy, recorded_at)
      VALUES ($1, ${formatLocationForDB(location.latitude, location.longitude)}, $2, $3, $4, CURRENT_TIMESTAMP)
      RETURNING id
    `;

    const values = [driverId, speed, heading, accuracy];
    const result = await db.query(query, values);
    return result.rows[0].id;
  }

  async batchInsertLocationHistory(locations) {
    if (!locations || locations.length === 0) return;

    // Build batch insert query
    const valueRows = [];
    const values = [];
    let paramIndex = 1;

    for (const loc of locations) {
      const { driver_id, location, speed, heading, accuracy } = loc;
      
      // Skip if location data is invalid
      if (!location || !location.latitude || !location.longitude) {
        console.warn('Skipping invalid location data:', loc);
        continue;
      }

      valueRows.push(
        `($${paramIndex++}, ${formatLocationForDB(location.latitude, location.longitude)}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, CURRENT_TIMESTAMP)`
      );
      values.push(driver_id, speed || null, heading || null, accuracy || null);
    }

    if (valueRows.length === 0) {
      console.warn('No valid locations to insert');
      return;
    }

    const query = `
      INSERT INTO driver_locations (driver_id, location, speed, heading, accuracy, recorded_at)
      VALUES ${valueRows.join(', ')}
    `;

    try {
      await db.query(query, values);
      console.log(`Successfully inserted ${valueRows.length} location records`);
    } catch (error) {
      console.error('Batch insert error:', error);
      throw error;
    }
  }

  async updateStatus(driverId, status) {
    const query = `
      UPDATE drivers
      SET status = $2
      WHERE id = $1
      RETURNING *
    `;

    const result = await db.query(query, [driverId, status]);
    return this.formatDriver(result.rows[0]);
  }

  async findNearbyDrivers(location, radiusKm, vehicleTier) {
    const query = `
      SELECT d.*,
             ST_X(d.current_location::geometry) as current_lng,
             ST_Y(d.current_location::geometry) as current_lat,
             ST_Distance(
               d.current_location::geography,
               ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography
             ) / 1000 as distance_km,
             u.first_name, u.last_name
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      WHERE d.status = $3
        AND d.vehicle_tier = $4
        AND d.is_verified = true
        AND ST_DWithin(
          d.current_location::geography,
          ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography,
          $5 * 1000
        )
      ORDER BY distance_km ASC, d.rating DESC, d.acceptance_rate DESC
      LIMIT 10
    `;

    const values = [
      location.latitude,
      location.longitude,
      DriverStatus.ONLINE,
      vehicleTier,
      radiusKm
    ];

    const result = await db.query(query, values);
    return result.rows.map(row => this.formatDriver(row));
  }

  async incrementTotalTrips(driverId) {
    const query = `
      UPDATE drivers
      SET total_trips = total_trips + 1
      WHERE id = $1
    `;

    await db.query(query, [driverId]);
  }

  async updateRating(driverId, newRating) {
    const query = `
      UPDATE drivers
      SET rating = $2
      WHERE id = $1
    `;

    await db.query(query, [driverId, newRating]);
  }

  async createWithUser(driverData) {
    const {
      id,
      first_name,
      last_name,
      email,
      phone,
      password_hash,
      vehicle_make,
      vehicle_model,
      vehicle_plate,
      vehicle_tier,
      current_location,
      status
    } = driverData;

    // Start transaction
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      // First create user
      const userQuery = `
        INSERT INTO users (email, phone, password_hash, first_name, last_name, role)
        VALUES ($1, $2, $3, $4, $5, 'DRIVER')
        RETURNING id
      `;
      const userResult = await client.query(userQuery, [
        email,
        phone,
        password_hash,
        first_name,
        last_name
      ]);
      const userId = userResult.rows[0].id;

      // Then create driver with specific ID
      const driverQuery = `
        INSERT INTO drivers (
          id, user_id, license_number, vehicle_tier, vehicle_make,
          vehicle_model, vehicle_plate, status, current_location
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          ${current_location ? formatLocationForDB(current_location.latitude, current_location.longitude) : 'NULL'}
        )
        RETURNING *
      `;
      const driverResult = await client.query(driverQuery, [
        id,
        userId,
        `LIC_${id.substring(0, 8)}`, // Generate temporary license number
        vehicle_tier,
        vehicle_make,
        vehicle_model,
        vehicle_plate,
        status
      ]);

      await client.query('COMMIT');

      // Return combined driver data
      return {
        ...driverResult.rows[0],
        first_name,
        last_name,
        email,
        phone
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  formatDriver(row) {
    if (!row) return null;

    return {
      id: row.id,
      user_id: row.user_id,
      license_number: row.license_number,
      vehicle_tier: row.vehicle_tier,
      vehicle_make: row.vehicle_make,
      vehicle_model: row.vehicle_model,
      vehicle_year: row.vehicle_year,
      vehicle_plate: row.vehicle_plate,
      status: row.status,
      rating: parseFloat(row.rating),
      total_trips: row.total_trips,
      acceptance_rate: parseFloat(row.acceptance_rate),
      current_location: row.current_lng && row.current_lat ? {
        latitude: row.current_lat,
        longitude: row.current_lng
      } : null,
      distance_km: row.distance_km ? parseFloat(row.distance_km) : undefined,
      last_location_update: row.last_location_update,
      is_verified: row.is_verified,
      created_at: row.created_at,
      updated_at: row.updated_at,
      // User info if joined
      first_name: row.first_name,
      last_name: row.last_name,
      phone: row.phone,
      email: row.email
    };
  }
}

module.exports = new DriverRepository();