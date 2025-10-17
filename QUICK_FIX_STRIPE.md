# ⚡ QUICK FIX - Stripe Payment Error

## ✅ What I Fixed

1. ✅ Added missing route: `POST /v1/payments/create-intent` in `BE/src/routes/index.js`
2. ✅ Created `frontend/.env` with placeholder keys
3. ✅ Created `BE/.env` with placeholder keys

## 🔑 Get Your Stripe Keys (2 minutes)

### Option 1: Create Free Stripe Account
1. Go to: https://dashboard.stripe.com/register
2. Sign up (free)
3. Skip onboarding to dashboard
4. Click "Developers" → "API keys"
5. Copy both keys

### Option 2: Use Test Keys
If you already have a Stripe account:
1. Go to: https://dashboard.stripe.com/test/apikeys
2. Make sure you're in **TEST mode** (toggle at top)
3. Copy:
   - **Publishable key** (starts with `pk_test_`)
   - **Secret key** (click "Reveal" then copy, starts with `sk_test_`)

---

## 📝 Update the .env Files

### 1. Frontend `.env` file:

Open: `/Users/akshat/Desktop/Rider/frontend/.env`

Replace this line:
```
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY_HERE
```

With your actual key:
```
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_51QQTKyP4wv...your_actual_key
```

### 2. Backend `.env` file:

Open: `/Users/akshat/Desktop/Rider/BE/.env`

Replace this line:
```
STRIPE_SECRET_KEY=sk_test_YOUR_KEY_HERE
```

With your actual key:
```
STRIPE_SECRET_KEY=sk_test_51QQTKyP4wv...your_actual_key
```

---

## 🚀 Restart Servers

**After updating both .env files:**

```bash
# Stop any running servers (Ctrl+C in their terminals)

# Terminal 1 - Backend
cd /Users/akshat/Desktop/Rider/BE
npm start

# Terminal 2 - Frontend (NEW TERMINAL)
cd /Users/akshat/Desktop/Rider/frontend
npm start
```

**⚠️ MUST restart frontend to load new environment variables!**

---

## ✅ Test It

1. Complete a trip (request → accept → start → end)
2. Payment modal should appear
3. Enter test card: `4242 4242 4242 4242`
4. Expiry: `12/25`, CVC: `123`
5. Click "Pay"
6. ✅ Should work!

---

## 🎯 Quick Commands

```bash
# Edit frontend .env
nano /Users/akshat/Desktop/Rider/frontend/.env
# Paste your pk_test_ key, save (Ctrl+X, Y, Enter)

# Edit backend .env
nano /Users/akshat/Desktop/Rider/BE/.env
# Paste your sk_test_ key, save (Ctrl+X, Y, Enter)

# Restart backend
cd /Users/akshat/Desktop/Rider/BE && npm start

# Restart frontend (new terminal)
cd /Users/akshat/Desktop/Rider/frontend && npm start
```

---

## 📋 Summary

**Files Created:**
- ✅ `frontend/.env` - Contains placeholder Stripe publishable key
- ✅ `BE/.env` - Contains placeholder Stripe secret key

**What You Need to Do:**
1. Get Stripe keys (2 min) - https://dashboard.stripe.com/test/apikeys
2. Replace placeholders in both `.env` files (1 min)
3. Restart both servers (1 min)
4. Test payment (2 min)

**Total Time: ~5 minutes** ⏱️

---

**After this, your payment flow will work perfectly!** 🎉

