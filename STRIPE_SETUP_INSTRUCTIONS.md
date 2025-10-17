# 🔑 Stripe API Keys Setup

## Issue Fixed
✅ Added the missing payment route `/v1/payments/create-intent`
✅ Created `.env` files with placeholder Stripe keys

## ⚠️ IMPORTANT: Replace Placeholder Keys

The `.env` files contain **placeholder Stripe keys**. You need to replace them with your **actual test keys**.

---

## How to Get Your Stripe Keys

### Step 1: Go to Stripe Dashboard
Visit: https://dashboard.stripe.com/test/apikeys

### Step 2: Get Your Keys
You'll see two keys:
1. **Publishable key** - starts with `pk_test_`
2. **Secret key** - starts with `sk_test_`

---

## Step 3: Update `.env` Files

### Frontend `.env` file:
```bash
# Location: /Users/akshat/Desktop/Rider/frontend/.env

REACT_APP_API_URL=http://localhost:3000
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_ACTUAL_KEY_HERE
```

### Backend `.env` file:
```bash
# Location: /Users/akshat/Desktop/Rider/BE/.env

STRIPE_SECRET_KEY=sk_test_YOUR_ACTUAL_KEY_HERE
STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_ACTUAL_KEY_HERE
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here
```

---

## Step 4: Restart Services

After updating the keys, restart both servers:

```bash
# Terminal 1 - Backend
cd /Users/akshat/Desktop/Rider/BE
npm restart

# Terminal 2 - Frontend  
cd /Users/akshat/Desktop/Rider/frontend
npm start
```

**IMPORTANT:** Frontend MUST be restarted to pick up new environment variables!

---

## Test Card Numbers

Use these for testing payments:

**Success:**
- Card: `4242 4242 4242 4242`
- Expiry: `12/25`
- CVC: `123`
- ZIP: `12345`

**Declined:**
- Card: `4000 0000 0000 0002`

**Requires Authentication:**
- Card: `4000 0025 0000 3155`

---

## Verification

### 1. Check Frontend Console
After restart, no Stripe errors should appear

### 2. Complete a Trip
1. Request ride as rider
2. Accept as driver
3. Complete trip flow
4. End trip
5. Payment modal should appear
6. Enter test card
7. Payment should process successfully

### 3. Check Stripe Dashboard
Go to: https://dashboard.stripe.com/test/payments
You should see the test payment!

---

## Troubleshooting

### Error: "Please call Stripe() with your publishable key"
**Solution:**
1. Check `frontend/.env` has `REACT_APP_STRIPE_PUBLISHABLE_KEY`
2. Key starts with `pk_test_`
3. No quotes around the key
4. Restart frontend: `npm start`

### Error: "No such customer"
**Solution:**
- Using test keys in test mode
- Check backend `.env` has `STRIPE_SECRET_KEY` starting with `sk_test_`

### Payment Not Processing
**Check:**
1. Both keys are test keys (`pk_test_` and `sk_test_`)
2. Keys are from same Stripe account
3. Backend restarted after adding keys
4. Frontend restarted after adding keys

---

## Current Status

✅ **Fixed Issues:**
1. Added missing route: `POST /v1/payments/create-intent`
2. Created `.env` files
3. Added placeholder Stripe keys

⏳ **Next Steps:**
1. Get actual Stripe keys from dashboard
2. Replace placeholder keys in both `.env` files
3. Restart backend server
4. Restart frontend server
5. Test payment flow

---

## Quick Setup Commands

```bash
# 1. Open Stripe dashboard
open https://dashboard.stripe.com/test/apikeys

# 2. Copy your keys and edit .env files
# Frontend:
nano /Users/akshat/Desktop/Rider/frontend/.env
# Update REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY

# Backend:
nano /Users/akshat/Desktop/Rider/BE/.env
# Update STRIPE_SECRET_KEY=sk_test_YOUR_KEY

# 3. Restart services
# Backend
cd /Users/akshat/Desktop/Rider/BE && npm restart

# Frontend (in new terminal)
cd /Users/akshat/Desktop/Rider/frontend && npm start
```

---

**Status:** Ready to test after you add your actual Stripe keys! 🚀

