const db = require('../config/database');
const { formatLocationForDB, parsePoint } = require('../utils/helpers');
const { RideStatus } = require('../config/constants');

class RideRepository {
  async create(rideData) {
    const {
      rider_id,
      pickup_location,
      pickup_address,
      destination_location,
      destination_address,
      vehicle_tier,
      estimated_fare,
      surge_multiplier,
      idempotency_key
    } = rideData;

    const query = `
      INSERT INTO rides (
        rider_id, 
        pickup_location, 
        pickup_address, 
        destination_location, 
        destination_address, 
        vehicle_tier,
        estimated_fare,
        surge_multiplier,
        idempotency_key,
        status
      )
      VALUES ($1, ${formatLocationForDB(pickup_location.latitude, pickup_location.longitude)}, 
              $2, ${formatLocationForDB(destination_location.latitude, destination_location.longitude)}, 
              $3, $4, $5, $6, $7, $8)
      RETURNING *, 
                ST_X(pickup_location::geometry) as pickup_lng,
                ST_Y(pickup_location::geometry) as pickup_lat,
                ST_X(destination_location::geometry) as dest_lng,
                ST_Y(destination_location::geometry) as dest_lat
    `;

    const values = [
      rider_id,
      pickup_address,
      destination_address,
      vehicle_tier,
      estimated_fare,
      surge_multiplier || 1.0,
      idempotency_key,
      RideStatus.SEARCHING
    ];

    const result = await db.query(query, values);
    return this.formatRide(result.rows[0]);
  }

  async findById(rideId) {
    const query = `
      SELECT r.*,
             ST_X(r.pickup_location::geometry) as pickup_lng,
             ST_Y(r.pickup_location::geometry) as pickup_lat,
             ST_X(r.destination_location::geometry) as dest_lng,
             ST_Y(r.destination_location::geometry) as dest_lat,
             u.first_name as rider_first_name,
             u.last_name as rider_last_name,
             u.phone as rider_phone
      FROM rides r
      JOIN users u ON r.rider_id = u.id
      WHERE r.id = $1
    `;

    const result = await db.query(query, [rideId]);
    return result.rows[0] ? this.formatRide(result.rows[0]) : null;
  }

  async findByIdempotencyKey(key) {
    const query = `
      SELECT *,
             ST_X(pickup_location::geometry) as pickup_lng,
             ST_Y(pickup_location::geometry) as pickup_lat,
             ST_X(destination_location::geometry) as dest_lng,
             ST_Y(destination_location::geometry) as dest_lat
      FROM rides 
      WHERE idempotency_key = $1
    `;
    const result = await db.query(query, [key]);
    return result.rows[0] ? this.formatRide(result.rows[0]) : null;
  }

  async updateStatus(rideId, status, additionalData = {}) {
    const updateFields = [`status = $2`, `version = version + 1`];
    const values = [rideId, status];
    let paramIndex = 3;

    if (status === RideStatus.DRIVER_ASSIGNED && additionalData.driver_id) {
      updateFields.push(`driver_id = $${paramIndex++}`);
      updateFields.push(`driver_assigned_at = CURRENT_TIMESTAMP`);
      values.push(additionalData.driver_id);
    }

    if (status === RideStatus.DRIVER_ARRIVED) {
      updateFields.push(`driver_arrived_at = CURRENT_TIMESTAMP`);
    }

    if (status === RideStatus.TRIP_STARTED) {
      updateFields.push(`trip_started_at = CURRENT_TIMESTAMP`);
    }

    if (status === RideStatus.COMPLETED) {
      updateFields.push(`completed_at = CURRENT_TIMESTAMP`);
    }

    if (status === RideStatus.CANCELLED) {
      updateFields.push(`cancelled_at = CURRENT_TIMESTAMP`);
      if (additionalData.cancellation_reason) {
        updateFields.push(`cancellation_reason = $${paramIndex++}`);
        values.push(additionalData.cancellation_reason);
      }
    }

    const query = `
      UPDATE rides 
      SET ${updateFields.join(', ')}
      WHERE id = $1 AND version = $${paramIndex}
      RETURNING *,
                ST_X(pickup_location::geometry) as pickup_lng,
                ST_Y(pickup_location::geometry) as pickup_lat,
                ST_X(destination_location::geometry) as dest_lng,
                ST_Y(destination_location::geometry) as dest_lat
    `;
    values.push(additionalData.currentVersion || 1);

    const result = await db.query(query, values);
    
    if (result.rows.length === 0) {
      throw new Error('Optimistic lock failed - ride was modified by another process');
    }

    return this.formatRide(result.rows[0]);
  }

  async findActiveRidesByRider(riderId) {
    const query = `
      SELECT *,
             ST_X(pickup_location::geometry) as pickup_lng,
             ST_Y(pickup_location::geometry) as pickup_lat,
             ST_X(destination_location::geometry) as dest_lng,
             ST_Y(destination_location::geometry) as dest_lat
      FROM rides 
      WHERE rider_id = $1 
        AND status NOT IN ($2, $3)
      ORDER BY created_at DESC
    `;
    
    const result = await db.query(query, [riderId, RideStatus.COMPLETED, RideStatus.CANCELLED]);
    return result.rows.map(row => this.formatRide(row));
  }

  formatRide(row) {
    if (!row) return null;

    return {
      id: row.id,
      rider_id: row.rider_id,
      driver_id: row.driver_id,
      pickup_location: {
        latitude: parseFloat(row.pickup_lat),
        longitude: parseFloat(row.pickup_lng)
      },
      pickup_address: row.pickup_address,
      destination_location: {
        latitude: parseFloat(row.dest_lat),
        longitude: parseFloat(row.dest_lng)
      },
      destination_address: row.destination_address,
      vehicle_tier: row.vehicle_tier,
      status: row.status,
      estimated_fare: parseFloat(row.estimated_fare),
      surge_multiplier: parseFloat(row.surge_multiplier),
      requested_at: row.requested_at,
      driver_assigned_at: row.driver_assigned_at,
      driver_arrived_at: row.driver_arrived_at,
      trip_started_at: row.trip_started_at,
      completed_at: row.completed_at,
      cancelled_at: row.cancelled_at,
      cancellation_reason: row.cancellation_reason,
      version: row.version,
      created_at: row.created_at,
      updated_at: row.updated_at,
      // Additional rider info if joined
      rider_first_name: row.rider_first_name,
      rider_last_name: row.rider_last_name,
      rider_phone: row.rider_phone
    };
  }
}

module.exports = new RideRepository();