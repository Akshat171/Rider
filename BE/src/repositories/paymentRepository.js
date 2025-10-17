const db = require('../config/database');
const { PaymentStatus } = require('../config/constants');

class PaymentRepository {
  async create(paymentData) {
    const {
      trip_id,
      rider_id,
      amount,
      payment_method,
      payment_provider,
      idempotency_key,
      metadata
    } = paymentData;

    const query = `
      INSERT INTO payments (
        trip_id,
        rider_id,
        amount,
        payment_method,
        payment_provider,
        idempotency_key,
        status,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const values = [
      trip_id,
      rider_id,
      amount,
      payment_method,
      payment_provider,
      idempotency_key,
      PaymentStatus.PENDING,
      JSON.stringify(metadata || {})
    ];

    const result = await db.query(query, values);
    return this.formatPayment(result.rows[0]);
  }

  async findById(paymentId) {
    const query = 'SELECT * FROM payments WHERE id = $1';
    const result = await db.query(query, [paymentId]);
    return result.rows[0] ? this.formatPayment(result.rows[0]) : null;
  }

  async findByIdempotencyKey(key) {
    const query = 'SELECT * FROM payments WHERE idempotency_key = $1';
    const result = await db.query(query, [key]);
    return result.rows[0] ? this.formatPayment(result.rows[0]) : null;
  }

  async findByTripId(tripId) {
    const query = 'SELECT * FROM payments WHERE trip_id = $1 ORDER BY created_at DESC';
    const result = await db.query(query, [tripId]);
    return result.rows.map(row => this.formatPayment(row));
  }

  async updateStatus(paymentId, status, providerTransactionId = null) {
    const query = `
      UPDATE payments
      SET status = $2,
          provider_transaction_id = COALESCE($3, provider_transaction_id)
      WHERE id = $1
      RETURNING *
    `;

    const result = await db.query(query, [paymentId, status, providerTransactionId]);
    return this.formatPayment(result.rows[0]);
  }

  async incrementRetryCount(paymentId) {
    const query = `
      UPDATE payments
      SET retry_count = retry_count + 1,
          last_retry_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;

    const result = await db.query(query, [paymentId]);
    return this.formatPayment(result.rows[0]);
  }

  formatPayment(row) {
    if (!row) return null;

    return {
      id: row.id,
      trip_id: row.trip_id,
      rider_id: row.rider_id,
      amount: parseFloat(row.amount),
      payment_method: row.payment_method,
      payment_provider: row.payment_provider,
      provider_transaction_id: row.provider_transaction_id,
      status: row.status,
      idempotency_key: row.idempotency_key,
      retry_count: row.retry_count,
      last_retry_at: row.last_retry_at,
      metadata: row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }
}

module.exports = new PaymentRepository();