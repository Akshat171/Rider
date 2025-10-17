# 🚀 Quick Start - Payment Integration

## Prerequisites Done ✅

- ✅ Stripe packages installed
- ✅ PaymentModal component created
- ✅ WebSocket notifications configured
- ✅ Backend payment service ready

## What You Need to Do Now

### Step 1: Get Stripe Test Keys (5 minutes)

1. **Go to Stripe Dashboard:**
   - Visit: https://dashboard.stripe.com/register
   - Sign up (free for test mode)

2. **Get API Keys:**
   - Click **Developers** → **API Keys**
   - Copy **Publishable key** (starts with `pk_test_`)
   - Copy **Secret key** (click "Reveal test key", starts with `sk_test_`)

3. **Save for next step!**

### Step 2: Update Environment Variables

**Backend (.env):**
```bash
cd /Users/akshat/Desktop/Rider/BE

# Create .env from example if it doesn't exist
cp .env.example .env

# Edit .env and add:
STRIPE_SECRET_KEY=sk_test_YOUR_KEY_HERE
STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY_HERE
```

**Frontend (.env):**
```bash
cd /Users/akshat/Desktop/Rider/frontend

# Create .env from example if it doesn't exist
cp .env.example .env

# Edit .env and add:
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY_HERE
```

### Step 3: Setup Webhook (for local testing)

**Option A: Use Stripe CLI (Recommended)**

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login to Stripe
stripe login

# Forward webhooks to local backend (keep this running)
stripe listen --forward-to localhost:3000/v1/payments/webhook
```

**This will output:**
```
> Ready! Your webhook signing secret is whsec_xxx...
```

**Copy that secret to BE/.env:**
```bash
STRIPE_WEBHOOK_SECRET=whsec_xxx_from_above
```

**Option B: Skip webhooks for now**
- Payment will work, but driver won't get auto-notification
- You can add webhooks later

### Step 4: Restart Backend

```bash
cd /Users/akshat/Desktop/Rider/BE
npm restart
```

### Step 5: Restart Frontend

```bash
cd /Users/akshat/Desktop/Rider/frontend
npm start
```

---

## Testing the Payment Flow

### Complete Flow Test:

**1. Prepare (Two Browser Tabs):**
- Tab 1: Rider Dashboard
- Tab 2: Driver Dashboard

**2. Driver Goes Online:**
- Login as driver
- Click "Go Online"
- Wait for confirmation

**3. Rider Requests Ride:**
- Login as rider
- Set pickup & destination
- Click "Request Ride"

**4. Driver Accepts:**
- Driver sees incoming request
- Click "Accept"
- Click "I've Arrived"
- Click "Start Trip"

**5. Driver Completes Trip:**
- Click "End Trip"
- Enter distance/duration
- Submit

**6. Payment Modal Shows (Rider):**
- Fare breakdown appears
- Payment form loads
- **Use test card: `4242 4242 4242 4242`**
- Exp: `12/25`
- CVC: `123`
- Click "Pay ₹XXX"

**7. Payment Processes:**
- "Processing..." shows
- Stripe processes payment
- Success message appears

**8. Driver Gets Notification (if webhooks setup):**
- "💰 Payment Received!"
- Amount shows in earnings

---

## Test Cards

**Always Succeeds:**
```
Card: 4242 4242 4242 4242
Exp:  12/25
CVC:  123
ZIP:  12345
```

**Requires 3D Secure:**
```
Card: 4000 0027 6000 3184
Exp:  12/25
CVC:  123
```

**Declined:**
```
Card: 4000 0000 0000 0002
```

More test cards: https://stripe.com/docs/testing

---

## Troubleshooting

### "Stripe publishable key not found"

**Fix:**
```bash
# Make sure .env file exists and has the key
cat frontend/.env | grep STRIPE

# Should show:
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_xxx

# Restart frontend after adding
```

### Payment modal doesn't open

**Check:**
1. Trip ended successfully?
2. Browser console for errors?
3. PaymentModal imported in RiderDashboard?

**Quick fix - Add to RiderDashboard.tsx:**
```typescript
import PaymentModal from '../components/PaymentModal';
import { useState, useEffect } from 'react';

// In component:
const [showPaymentModal, setShowPaymentModal] = useState(false);
const [completedTrip, setCompletedTrip] = useState<any>(null);

// Listen for trip end:
useEffect(() => {
  socketService.onTripEnded((data: any) => {
    setCompletedTrip(data.trip);
    setShowPaymentModal(true);
  });
}, []);

// In JSX (before closing tag):
{showPaymentModal && completedTrip && (
  <PaymentModal
    isOpen={showPaymentModal}
    onClose={() => setShowPaymentModal(false)}
    tripId={completedTrip.id}
    amount={completedTrip.total_fare}
    fareBreakdown={{
      baseFare: completedTrip.base_fare || 50,
      distanceFare: completedTrip.distance_fare || 150,
      timeFare: completedTrip.time_fare || 75,
      totalFare: completedTrip.total_fare
    }}
    onPaymentSuccess={() => {
      alert('✅ Payment successful!');
      setShowPaymentModal(false);
    }}
  />
)}
```

### Driver not receiving payment notification

**Check:**
1. Stripe webhook setup?
2. Driver is online?
3. Backend logs show "Payment notification sent"?

**Add to DriverDashboard.tsx:**
```typescript
useEffect(() => {
  if (isOnline && user?.id) {
    socketService.onPaymentCompleted((data: any) => {
      alert(`💰 Payment Received!\n₹${data.amount}\nTransaction: ${data.transaction_id}`);
      setTotalEarnings(prev => prev + data.amount);
    });
  }
}, [isOnline, user?.id]);
```

---

## What's Next?

After payment works:

1. **Add Payment History**
   - Show past payments to rider
   - Show earnings to driver

2. **Add Receipts**
   - Email receipt to rider
   - Generate invoice for driver

3. **Production Setup**
   - Get live Stripe keys
   - Setup production webhook
   - Test with real cards

4. **Additional Features**
   - Refund support
   - Split payments
   - Platform commission
   - Driver payouts

---

## Need Help?

**Documentation:**
- Full Guide: `STRIPE_PAYMENT_IMPLEMENTATION.md`
- Stripe Docs: https://stripe.com/docs/payments

**Common Issues:**
- Check `.env` files have correct keys
- Verify Stripe Dashboard → Developers → API Keys
- Check browser console for errors
- Check backend logs for Stripe errors

---

**Status:** Ready to test! 🎉

Just add your Stripe keys and test with the test card above!

