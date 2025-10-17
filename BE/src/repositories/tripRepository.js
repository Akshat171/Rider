const db = require('../config/database');
const { formatLocationForDB, parsePoint } = require('../utils/helpers');
const { TripStatus } = require('../config/constants');

class TripRepository {
  async create(tripData) {
    const {
      ride_id,
      driver_id,
      rider_id,
      start_location,
      base_fare,
      surge_amount
    } = tripData;

    const query = `
      INSERT INTO trips (
        ride_id,
        driver_id,
        rider_id,
        start_location,
        base_fare,
        surge_amount,
        status
      )
      VALUES ($1, $2, $3, ${formatLocationForDB(start_location.latitude, start_location.longitude)}, $4, $5, $6)
      RETURNING *
    `;

    const values = [ride_id, driver_id, rider_id, base_fare, surge_amount, TripStatus.ACTIVE];

    const result = await db.query(query, values);
    return this.formatTrip(result.rows[0]);
  }

  async findById(tripId) {
    const query = `
      SELECT t.*,
             ST_X(t.start_location::geometry) as start_lng,
             ST_Y(t.start_location::geometry) as start_lat,
             ST_X(t.end_location::geometry) as end_lng,
             ST_Y(t.end_location::geometry) as end_lat
      FROM trips t
      WHERE t.id = $1
    `;

    const result = await db.query(query, [tripId]);
    return result.rows[0] ? this.formatTrip(result.rows[0]) : null;
  }

  async findByRideId(rideId) {
    const query = `
      SELECT t.*,
             ST_X(t.start_location::geometry) as start_lng,
             ST_Y(t.start_location::geometry) as start_lat,
             ST_X(t.end_location::geometry) as end_lng,
             ST_Y(t.end_location::geometry) as end_lat
      FROM trips t
      WHERE t.ride_id = $1
    `;

    const result = await db.query(query, [rideId]);
    return result.rows[0] ? this.formatTrip(result.rows[0]) : null;
  }

  async endTrip(tripId, endData) {
    const {
      end_location,
      distance_km,
      duration_minutes,
      distance_fare,
      time_fare,
      total_fare
    } = endData;

    const query = `
      UPDATE trips
      SET end_location = ${formatLocationForDB(end_location.latitude, end_location.longitude)},
          distance_km = $2,
          duration_minutes = $3,
          distance_fare = $4,
          time_fare = $5,
          total_fare = $6,
          status = $7,
          ended_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;

    const values = [
      tripId,
      distance_km,
      duration_minutes,
      distance_fare,
      time_fare,
      total_fare,
      TripStatus.COMPLETED
    ];

    const result = await db.query(query, values);
    return this.formatTrip(result.rows[0]);
  }

  async updateStatus(tripId, status) {
    const query = `
      UPDATE trips
      SET status = $2
      WHERE id = $1
      RETURNING *
    `;

    const result = await db.query(query, [tripId, status]);
    return this.formatTrip(result.rows[0]);
  }

  formatTrip(row) {
    if (!row) return null;

    return {
      id: row.id,
      ride_id: row.ride_id,
      driver_id: row.driver_id,
      rider_id: row.rider_id,
      status: row.status,
      start_location: {
        latitude: row.start_lat || parsePoint(row.start_location)?.latitude,
        longitude: row.start_lng || parsePoint(row.start_location)?.longitude
      },
      end_location: row.end_lng && row.end_lat ? {
        latitude: row.end_lat,
        longitude: row.end_lng
      } : null,
      distance_km: row.distance_km ? parseFloat(row.distance_km) : null,
      duration_minutes: row.duration_minutes,
      base_fare: parseFloat(row.base_fare),
      distance_fare: row.distance_fare ? parseFloat(row.distance_fare) : null,
      time_fare: row.time_fare ? parseFloat(row.time_fare) : null,
      surge_amount: parseFloat(row.surge_amount),
      total_fare: row.total_fare ? parseFloat(row.total_fare) : null,
      started_at: row.started_at,
      paused_at: row.paused_at,
      resumed_at: row.resumed_at,
      ended_at: row.ended_at,
      route_polyline: row.route_polyline,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }
}

module.exports = new TripRepository();