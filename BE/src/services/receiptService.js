const tripRepository = require('../repositories/tripRepository');
const rideRepository = require('../repositories/rideRepository');
const driverRepository = require('../repositories/driverRepository');
const { AppError } = require('../middleware/errorHandler');
const { HttpStatus, ErrorMessages } = require('../config/constants');

class ReceiptService {
  /**
   * Generate receipt for a completed trip
   */
  async generateReceipt(tripId) {
    // Get trip details
    const trip = await tripRepository.findById(tripId);
    if (!trip) {
      throw new AppError(ErrorMessages.TRIP_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Get ride details
    const ride = await rideRepository.findById(trip.ride_id);
    if (!ride) {
      throw new AppError(ErrorMessages.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // Get driver details
    const driver = await driverRepository.findById(trip.driver_id);

    // Calculate receipt details
    const receipt = {
      receipt_id: `RCT-${trip.id.split('-')[0].toUpperCase()}`,
      trip_id: trip.id,
      ride_id: ride.id,
      date: trip.completed_at || trip.created_at,
      
      // Rider details
      rider: {
        id: trip.rider_id,
        name: ride.rider_first_name && ride.rider_last_name 
          ? `${ride.rider_first_name} ${ride.rider_last_name}` 
          : 'N/A'
      },

      // Driver details
      driver: {
        id: trip.driver_id,
        name: driver ? `${driver.first_name} ${driver.last_name}` : 'N/A',
        vehicle: driver 
          ? `${driver.vehicle_make} ${driver.vehicle_model} (${driver.vehicle_plate})`
          : 'N/A'
      },

      // Trip details
      trip_details: {
        pickup_address: ride.pickup_address,
        destination_address: ride.destination_address,
        distance_km: parseFloat(trip.distance_km || 0),
        duration_minutes: trip.duration_minutes || 0,
        started_at: trip.started_at,
        ended_at: trip.completed_at
      },

      // Fare breakdown
      fare_breakdown: {
        base_fare: parseFloat(trip.base_fare || 0),
        distance_fare: parseFloat(trip.distance_fare || 0),
        time_fare: parseFloat(trip.time_fare || 0),
        surge_amount: parseFloat(trip.surge_amount || 0),
        subtotal: parseFloat(trip.base_fare || 0) + 
                  parseFloat(trip.distance_fare || 0) + 
                  parseFloat(trip.time_fare || 0),
        surge_multiplier: parseFloat(ride.surge_multiplier || 1),
        total_fare: parseFloat(trip.total_fare || 0)
      },

      // Payment details
      payment: {
        method: 'N/A', // Will be filled from payment service
        status: 'pending',
        transaction_id: null
      },

      // Vehicle tier
      vehicle_tier: ride.vehicle_tier,

      // Generated at
      generated_at: new Date().toISOString()
    };

    return receipt;
  }

  /**
   * Generate detailed receipt with payment info
   */
  async generateDetailedReceipt(tripId, paymentDetails = null) {
    const receipt = await this.generateReceipt(tripId);

    // Add payment details if provided
    if (paymentDetails) {
      receipt.payment = {
        method: paymentDetails.payment_method || 'N/A',
        status: paymentDetails.status || 'pending',
        transaction_id: paymentDetails.transaction_id || null,
        paid_at: paymentDetails.completed_at || null
      };
    }

    return receipt;
  }

  /**
   * Generate receipt summary (minimal info)
   */
  async generateReceiptSummary(tripId) {
    const receipt = await this.generateReceipt(tripId);

    return {
      receipt_id: receipt.receipt_id,
      trip_id: receipt.trip_id,
      date: receipt.date,
      from: receipt.trip_details.pickup_address,
      to: receipt.trip_details.destination_address,
      distance: `${receipt.trip_details.distance_km} km`,
      duration: `${receipt.trip_details.duration_minutes} min`,
      amount: receipt.fare_breakdown.total_fare,
      currency: 'INR',
      driver: receipt.driver.name,
      vehicle: receipt.driver.vehicle
    };
  }

  /**
   * Format receipt for email/SMS
   */
  formatReceiptForMessage(receipt) {
    return `
🧾 RIDE RECEIPT
Receipt ID: ${receipt.receipt_id}
Date: ${new Date(receipt.date).toLocaleString()}

👤 Driver: ${receipt.driver.name}
🚗 Vehicle: ${receipt.driver.vehicle}

📍 From: ${receipt.trip_details.pickup_address}
📍 To: ${receipt.trip_details.destination_address}

📊 TRIP DETAILS:
Distance: ${receipt.trip_details.distance_km} km
Duration: ${receipt.trip_details.duration_minutes} minutes

💰 FARE BREAKDOWN:
Base Fare: ₹${receipt.fare_breakdown.base_fare}
Distance Charge: ₹${receipt.fare_breakdown.distance_fare}
Time Charge: ₹${receipt.fare_breakdown.time_fare}
${receipt.fare_breakdown.surge_multiplier > 1 ? `Surge (${receipt.fare_breakdown.surge_multiplier}x): ₹${receipt.fare_breakdown.surge_amount}` : ''}
━━━━━━━━━━━━━━━
TOTAL: ₹${receipt.fare_breakdown.total_fare}

Thank you for riding with us! 🙏
    `.trim();
  }

  /**
   * Generate receipt HTML (for email)
   */
  generateReceiptHTML(receipt) {
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4CAF50; color: white; padding: 20px; text-align: center; }
    .section { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
    .row { display: flex; justify-content: space-between; margin: 10px 0; }
    .total { font-size: 24px; font-weight: bold; color: #4CAF50; }
    .footer { text-align: center; margin-top: 30px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🧾 Ride Receipt</h1>
    <p>Receipt ID: ${receipt.receipt_id}</p>
  </div>
  
  <div class="section">
    <h3>Trip Details</h3>
    <div class="row"><span>From:</span><strong>${receipt.trip_details.pickup_address}</strong></div>
    <div class="row"><span>To:</span><strong>${receipt.trip_details.destination_address}</strong></div>
    <div class="row"><span>Distance:</span><strong>${receipt.trip_details.distance_km} km</strong></div>
    <div class="row"><span>Duration:</span><strong>${receipt.trip_details.duration_minutes} min</strong></div>
  </div>

  <div class="section">
    <h3>Driver & Vehicle</h3>
    <div class="row"><span>Driver:</span><strong>${receipt.driver.name}</strong></div>
    <div class="row"><span>Vehicle:</span><strong>${receipt.driver.vehicle}</strong></div>
  </div>

  <div class="section">
    <h3>Fare Breakdown</h3>
    <div class="row"><span>Base Fare:</span><span>₹${receipt.fare_breakdown.base_fare}</span></div>
    <div class="row"><span>Distance Charge:</span><span>₹${receipt.fare_breakdown.distance_fare}</span></div>
    <div class="row"><span>Time Charge:</span><span>₹${receipt.fare_breakdown.time_fare}</span></div>
    ${receipt.fare_breakdown.surge_multiplier > 1 ? 
      `<div class="row"><span>Surge (${receipt.fare_breakdown.surge_multiplier}x):</span><span>₹${receipt.fare_breakdown.surge_amount}</span></div>` 
      : ''}
    <hr>
    <div class="row total"><span>TOTAL:</span><span>₹${receipt.fare_breakdown.total_fare}</span></div>
  </div>

  <div class="footer">
    <p>Thank you for riding with us! 🙏</p>
    <p><small>Generated on ${new Date(receipt.generated_at).toLocaleString()}</small></p>
  </div>
</body>
</html>
    `.trim();
  }
}

module.exports = new ReceiptService();

