#!/usr/bin/env node
require('dotenv').config();
const jwt = require('jsonwebtoken');

/**
 * Token Generator for Testing
 * Generates JWT tokens for development/testing
 */

const SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
const EXPIRE = process.env.JWT_EXPIRE || '24h';

function generateToken(userId, role = 'RIDER', additionalData = {}) {
  const payload = {
    id: userId,
    userId: userId, // Some systems use userId
    role: role,
    ...additionalData
  };

  const token = jwt.sign(payload, SECRET, { expiresIn: EXPIRE });
  return token;
}

// Parse command line arguments
const args = process.argv.slice(2);
const userId = args[0] || 'rider-123';
const role = args[1] || 'RIDER';

console.log('\n🔑 JWT Token Generator\n');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

// Generate token
const token = generateToken(userId, role);

console.log('\n📋 Token Details:');
console.log(`   User ID: ${userId}`);
console.log(`   Role: ${role}`);
console.log(`   Expires: ${EXPIRE}`);
console.log('\n🎫 JWT Token:');
console.log(`   ${token}`);
console.log('\n📝 Decoded Payload:');
console.log(JSON.stringify(jwt.decode(token), null, 2));

console.log('\n🔧 Usage in curl:');
console.log(`
curl -X POST http://localhost:3000/v1/rides \\
  -H "Authorization: Bearer ${token}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "pickup_location": {"latitude": 28.6139, "longitude": 77.2090},
    "pickup_address": "Connaught Place, Delhi",
    "destination_location": {"latitude": 28.5355, "longitude": 77.3910},
    "destination_address": "Noida Sector 62",
    "vehicle_tier": "ECONOMY",
    "payment_method": "CARD"
  }'
`);

console.log('\n💡 Generate custom token:');
console.log(`   node generate-token.js <user-id> <role>`);
console.log(`   Example: node generate-token.js rider-456 RIDER`);
console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

// Export for programmatic use
if (require.main !== module) {
  module.exports = { generateToken };
}

