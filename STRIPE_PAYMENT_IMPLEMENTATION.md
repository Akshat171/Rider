# 💳 Stripe Payment Integration - Complete Implementation

## Overview

This implementation provides a complete payment flow for ride-hailing trips using Stripe:

1. **Trip Completion** → Shows payment summary to rider
2. **Payment Modal** → Rider pays through Stripe Elements
3. **Payment Processing** → Stripe handles the transaction
4. **Driver Notification** → Driver receives payment confirmation via WebSocket
5. **Payment History** → Both rider and driver can view payment details

---

## Backend Implementation ✅

### 1. Payment Service

**File:** `BE/src/services/payment/paymentService.js`

**Features:**
- ✅ Creates Stripe Payment Intents
- ✅ Handles payment confirmation
- ✅ Processes Stripe webhooks
- ✅ Notifies driver via WebSocket when payment completes
- ✅ Stores payment records in database
- ✅ Supports refunds

**Key Methods:**
- `createPaymentIntent(tripId, riderId)` - Creates payment intent for frontend
- `processStripePayment(payment)` - Processes payment with Stripe
- `handleWebhook(event)` - Handles Stripe webhook events
- `notifyPaymentCompletedToDriver()` - Notifies driver via WebSocket

### 2. WebSocket Notifications

**File:** `BE/src/websocket/socketHandler.js`

**Added Method:**
```javascript
notifyPaymentCompletedToDriver(userId, driverId, paymentDetails) {
  this.io.to(`user:${userId}`).emit('payment:completed', {
    ...paymentDetails,
    timestamp: new Date().toISOString()
  });
}
```

**Payment Details:**
```javascript
{
  amount: 275.50,
  payment_id: "uuid",
  transaction_id: "pi_xxx_stripe_id",
  trip_id: "uuid",
  timestamp: "2025-10-16T..."
}
```

---

## Frontend Implementation ✅

### 1. Payment Modal Component

**Files Created:**
- `frontend/src/components/PaymentModal.tsx`
- `frontend/src/components/PaymentModal.css`

**Features:**
- ✅ Beautiful, responsive payment UI
- ✅ Stripe Elements integration
- ✅ Fare breakdown display
- ✅ Real-time payment processing
- ✅ Error handling
- ✅ Loading states
- ✅ Success/failure notifications

**Props:**
```typescript
interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  tripId: string;
  amount: number;
  fareBreakdown: {
    baseFare: number;
    distanceFare: number;
    timeFare: number;
    totalFare: number;
  };
  onPaymentSuccess: () => void;
}
```

### 2. Socket Service Update

**File:** `frontend/src/services/socket.ts`

**Added Method:**
```typescript
onPaymentCompleted(callback: (data: any) => void) {
  if (!this.socket) return;
  
  this.socket.on('payment:completed', (data) => {
    console.log('💰 Payment completed:', data);
    callback(data);
  });
}
```

### 3. Dependencies Installed

```json
{
  "@stripe/stripe-js": "^latest",
  "@stripe/react-stripe-js": "^latest"
}
```

---

## How to Integrate into Dashboards

### For Rider Dashboard

**Add these states:**
```typescript
const [showPaymentModal, setShowPaymentModal] = useState(false);
const [completedTrip, setCompletedTrip] = useState<any>(null);
```

**Listen for trip completion:**
```typescript
useEffect(() => {
  socketService.onTripEnded((data: any) => {
    console.log('🏁 Trip ended:', data);
    setCompletedTrip(data.trip);
    setShowPaymentModal(true);
  });
}, []);
```

**Add Payment Modal to JSX:**
```tsx
import PaymentModal from '../components/PaymentModal';

// In the component return:
{showPaymentModal && completedTrip && (
  <PaymentModal
    isOpen={showPaymentModal}
    onClose={() => setShowPaymentModal(false)}
    tripId={completedTrip.id}
    amount={completedTrip.total_fare}
    fareBreakdown={{
      baseFare: completedTrip.base_fare,
      distanceFare: completedTrip.distance_fare,
      timeFare: completedTrip.time_fare,
      totalFare: completedTrip.total_fare
    }}
    onPaymentSuccess={() => {
      alert('Payment successful! Thank you for your ride.');
      setShowPaymentModal(false);
      setCompletedTrip(null);
    }}
  />
)}
```

### For Driver Dashboard

**Add state for earnings notification:**
```typescript
const [paymentNotification, setPaymentNotification] = useState<any>(null);
```

**Listen for payment completion:**
```typescript
useEffect(() => {
  if (isOnline && user?.id) {
    socketService.connect(user.id, 'driver');
    
    // Listen for payment notifications
    socketService.onPaymentCompleted((data: any) => {
      console.log('💰 Payment received:', data);
      setPaymentNotification(data);
      setTotalEarnings(prev => prev + data.amount);
      
      // Show notification
      alert(`💰 Payment Received!\nAmount: ₹${data.amount}\nTransaction ID: ${data.transaction_id}`);
      
      // Auto-clear after 5 seconds
      setTimeout(() => setPaymentNotification(null), 5000);
    });
  }
}, [isOnline, user?.id]);
```

**Show notification banner (optional):**
```tsx
{paymentNotification && (
  <div className="payment-notification">
    <span>💰</span>
    <div>
      <strong>Payment Received!</strong>
      <p>₹{paymentNotification.amount} credited to your account</p>
    </div>
  </div>
)}
```

---

## Environment Variables Setup

### Backend (.env)

Create or update `BE/.env`:

```bash
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_...  # Get from Stripe Dashboard
STRIPE_PUBLISHABLE_KEY=pk_test_...  # For reference only
STRIPE_WEBHOOK_SECRET=whsec_...  # Get from Stripe Dashboard

# Existing variables...
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=...
```

### Frontend (.env)

Create or update `frontend/.env`:

```bash
# API Configuration
REACT_APP_API_URL=http://localhost:3000

# Stripe Configuration
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_...  # Get from Stripe Dashboard
```

---

## Stripe Dashboard Setup

### 1. Create Stripe Account

1. Go to https://stripe.com
2. Sign up for an account
3. Verify your email

### 2. Get API Keys

**Test Mode (for development):**

1. Go to Stripe Dashboard
2. Click **Developers** → **API Keys**
3. Copy **Publishable key** (starts with `pk_test_`)
4. Click **Reveal test key** for **Secret key** (starts with `sk_test_`)

**Save these to your .env files!**

### 3. Setup Webhook Endpoint

**For local development (using Stripe CLI):**

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login to Stripe
stripe login

# Forward webhooks to local backend
stripe listen --forward-to localhost:3000/v1/payments/webhook
```

**This will output a webhook secret like:** `whsec_...`

**Add to BE/.env:**
```bash
STRIPE_WEBHOOK_SECRET=whsec_...
```

**For production:**

1. Go to **Developers** → **Webhooks**
2. Click **Add endpoint**
3. Enter your endpoint URL: `https://yourdomain.com/v1/payments/webhook`
4. Select events to listen to:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
5. Copy the **Signing secret** to your .env

### 4. Enable Payment Methods

1. Go to **Settings** → **Payment methods**
2. Enable:
   - ✅ Cards
   - ✅ UPI (for India)
   - ✅ Wallets (Google Pay, etc.)
   - ✅ Net banking

---

## Payment Flow Diagram

```
┌─────────────────────────────────────────────────────────┐
│                 TRIP COMPLETION FLOW                     │
└─────────────────────────────────────────────────────────┘

1. Driver clicks "End Trip"
   ↓
2. Backend calculates fare
   ├─ Base fare
   ├─ Distance fare
   ├─ Time fare
   └─ Total = ₹275.50
   ↓
3. Backend sends trip:ended event via WebSocket
   ↓
4. Rider receives notification
   ├─ Shows trip summary
   └─ Payment Modal opens automatically
   ↓
5. Rider sees fare breakdown
   ↓
6. Frontend requests Payment Intent from backend
   ├─ POST /v1/payments/create-intent
   └─ Receives client_secret
   ↓
7. Stripe Elements loads in modal
   ↓
8. Rider enters payment details
   ├─ Card number
   ├─ Expiry
   ├─ CVC
   └─ (or selects UPI/Wallet)
   ↓
9. Rider clicks "Pay ₹275.50"
   ↓
10. Frontend confirms payment with Stripe
    ├─ Uses Stripe SDK
    └─ Stripe processes payment
    ↓
11. Stripe sends webhook to backend
    ├─ Event: payment_intent.succeeded
    └─ Backend updates payment status
    ↓
12. Backend notifies driver via WebSocket
    ├─ Event: payment:completed
    └─ Driver receives amount + transaction ID
    ↓
13. Driver sees notification
    ├─ "💰 Payment Received!"
    ├─ Amount: ₹275.50
    └─ Earnings updated
    ↓
14. Rider sees success message
    └─ Modal closes
```

---

## API Endpoints

### Create Payment Intent

```
POST /v1/payments/create-intent
```

**Request:**
```json
{
  "trip_id": "uuid",
  "rider_id": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Payment intent created successfully",
  "data": {
    "client_secret": "pi_xxx_secret_xxx",
    "amount": 275.50
  }
}
```

### Stripe Webhook

```
POST /v1/payments/webhook
```

**Headers:**
```
stripe-signature: t=...,v1=...
```

**Body:** Raw Stripe event

---

## Testing

### Test Mode Cards

Use these test cards in development:

**Success:**
- Card: `4242 4242 4242 4242`
- Exp: Any future date
- CVC: Any 3 digits
- ZIP: Any 5 digits

**Requires Authentication (3D Secure):**
- Card: `4000 0027 6000 3184`

**Declined:**
- Card: `4000 0000 0000 0002`

**Insufficient Funds:**
- Card: `4000 0000 0000 9995`

### Test UPI (India)

**Success:**
- UPI ID: `success@razorpay`

**Failure:**
- UPI ID: `failure@razorpay`

### Testing Webhooks Locally

```bash
# Terminal 1: Start backend
cd BE
npm start

# Terminal 2: Start Stripe webhook forwarding
stripe listen --forward-to localhost:3000/v1/payments/webhook

# Terminal 3: Trigger test payment
stripe trigger payment_intent.succeeded
```

---

## Security Best Practices

### ✅ Implemented

1. **Server-side validation** - Amount verified against trip fare
2. **Idempotency keys** - Prevents duplicate payments
3. **Webhook verification** - Signature validation
4. **Metadata** - Trip and rider IDs in Stripe
5. **User verification** - Trip ownership checked

### 🔒 Additional Recommendations

1. **Never store card details** - Let Stripe handle it
2. **Use HTTPS in production** - Required by Stripe
3. **Rotate API keys regularly**
4. **Monitor webhook failures**
5. **Set up Stripe Radar** - Fraud prevention

---

## Error Handling

### Common Errors & Solutions

**1. "Payment Intent creation failed"**
- Check Stripe API keys are correct
- Verify amount is valid (> 0)
- Check trip exists and belongs to rider

**2. "Webhook signature verification failed"**
- Verify `STRIPE_WEBHOOK_SECRET` is correct
- Check webhook endpoint is receiving raw body
- Ensure Stripe CLI is forwarding correctly

**3. "Payment requires additional authentication"**
- Expected for 3D Secure cards
- Frontend handles automatically
- Shows authentication modal to user

**4. "Driver not found in connected sockets"**
- Driver must be online
- Check WebSocket connection
- Verify driver.user_id is used (not driver_id)

---

## Monitoring & Logs

### Backend Logs

**Payment Created:**
```
💳 Trip xxx completed. Ready for payment of ₹275.50
```

**Payment Processing:**
```
✅ Payment completed for trip xxx
```

**Driver Notified:**
```
💰 [SOCKET] Payment notification sent to driver yyy (user: zzz)
```

### Frontend Console

**Payment Intent Fetched:**
```
Initializing payment for trip xxx
```

**Payment Success:**
```
✅ Payment successful: pi_xxx_stripe_id
💰 Payment completed: {amount: 275.50, ...}
```

---

## Production Deployment

### Checklist

- [ ] Switch to live Stripe API keys
- [ ] Update webhook endpoint to production URL
- [ ] Enable HTTPS
- [ ] Configure production webhook secret
- [ ] Test with real payment methods
- [ ] Set up Stripe Dashboard notifications
- [ ] Configure payment method types for your country
- [ ] Enable Stripe Radar (fraud detection)
- [ ] Set up payout schedule
- [ ] Configure tax settings if applicable

### Live API Keys

1. Switch to **Live mode** in Stripe Dashboard
2. Get **Live API keys** (pk_live_xxx and sk_live_xxx)
3. Update production .env files
4. Test thoroughly in staging first!

---

## Troubleshooting

### Payment Modal Not Showing

**Check:**
1. Trip ended successfully?
2. `trip:ended` WebSocket event received?
3. `showPaymentModal` state updated?
4. PaymentModal component imported?

### Stripe Elements Not Loading

**Check:**
1. `REACT_APP_STRIPE_PUBLISHABLE_KEY` set in .env?
2. Stripe packages installed? (`npm list @stripe/stripe-js`)
3. Client secret received from backend?
4. Browser console for errors?

### Driver Not Receiving Notification

**Check:**
1. Driver is online?
2. WebSocket connected with `user.id`?
3. Payment webhook processed successfully?
4. Backend logs show "Payment notification sent"?

---

## Cost & Fees

### Stripe Pricing (India)

**Domestic Cards:**
- 2% + ₹3 per successful transaction

**International Cards:**
- 3% + ₹3 per successful transaction

**UPI:**
- Free (currently)

**Example:**
```
Ride Fare: ₹275.50
Stripe Fee: ₹8.51 (2% + ₹3)
Driver Receives: ₹266.99
```

**Note:** Implement platform commission separately if needed.

---

## Next Steps

1. ✅ Install Stripe packages
2. ✅ Create PaymentModal component
3. ✅ Add WebSocket listeners
4. ⏳ **Update .env files with Stripe keys**
5. ⏳ **Integrate into Rider/Driver Dashboards**
6. ⏳ **Test payment flow end-to-end**
7. ⏳ **Setup Stripe webhooks**
8. ⏳ **Test with different payment methods**

---

## Support

**Stripe Documentation:**
- https://stripe.com/docs/payments/payment-intents
- https://stripe.com/docs/stripe-js/react
- https://stripe.com/docs/webhooks

**Common Issues:**
- Check Stripe Dashboard → Logs for payment errors
- Use Stripe CLI for local webhook testing
- Monitor backend logs for integration issues

---

**Status:** ✅ **Backend Complete** | ⏳ **Frontend Integration Pending**

The payment infrastructure is ready! Just need to:
1. Add Stripe keys to .env
2. Integrate PaymentModal into RiderDashboard
3. Add payment listener to DriverDashboard
4. Test the complete flow

