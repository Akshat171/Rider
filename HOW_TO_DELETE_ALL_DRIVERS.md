# 🗑️ How to Delete All Drivers

## Option 1: Using the Script (Recommended)

I've created a safe script that will delete all drivers and related data in a transaction.

```bash
cd /Users/akshat/Desktop/Rider/BE
node clear-drivers.js
```

**What it does:**
- ✅ Deletes in correct order (respects foreign keys)
- ✅ Uses transaction (all or nothing)
- ✅ Shows before/after counts
- ✅ Rolls back on error

**What gets deleted:**
- All drivers
- All driver location history
- All trips with drivers
- All payments for those trips
- Clears driver assignments from rides

**What stays:**
- User accounts (drivers can still login, just not be drivers)
- Rider data
- Database structure

---

## Option 2: Using SQL Directly

If you prefer to use psql directly:

```bash
cd /Users/akshat/Desktop/Rider/BE
psql -d ride_sharing -f delete-all-drivers.sql
```

---

## Option 3: Delete Driver Users Too

If you want to delete the user accounts as well:

Edit `clear-drivers.js` and uncomment lines 89-93:

```javascript
// Uncomment these lines:
console.log('🗑️  Deleting driver user accounts...');
const deleteUsers = await client.query("DELETE FROM users WHERE role = 'DRIVER'");
console.log(`   ✅ Deleted ${deleteUsers.rowCount} driver user accounts\n`);
```

Then run:
```bash
node clear-drivers.js
```

---

## Option 4: Manual SQL Commands

Connect to database:
```bash
psql -d ride_sharing -U postgres
```

Run these commands one by one:

```sql
BEGIN;

-- Delete payments
DELETE FROM payments
WHERE trip_id IN (SELECT id FROM trips WHERE driver_id IS NOT NULL);

-- Delete trips
DELETE FROM trips WHERE driver_id IS NOT NULL;

-- Clear driver assignments
UPDATE rides SET driver_id = NULL WHERE driver_id IS NOT NULL;

-- Delete location history
DELETE FROM driver_locations;

-- Delete drivers
DELETE FROM drivers;

-- Optional: Delete driver user accounts
-- DELETE FROM users WHERE role = 'DRIVER';

COMMIT;

-- Verify
SELECT COUNT(*) FROM drivers;
```

---

## After Deletion: Create New Test Drivers

### Method 1: Using the test user script

```bash
cd /Users/akshat/Desktop/Rider/BE
node create-test-user.js
```

### Method 2: Register via API

**Register a new driver:**
```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "driver1@test.com",
    "password": "password123",
    "first_name": "John",
    "last_name": "Driver",
    "phone": "+1234567890",
    "role": "DRIVER",
    "license_number": "DL123456",
    "vehicle_tier": "ECONOMY",
    "vehicle_make": "Toyota",
    "vehicle_model": "Camry",
    "vehicle_year": 2020,
    "vehicle_plate": "ABC123"
  }'
```

### Method 3: Register via Frontend

1. Go to: http://localhost:3001
2. Click "Register"
3. Fill in driver details
4. Submit

---

## Verify Deletion

Check counts:
```bash
psql -d ride_sharing -c "SELECT COUNT(*) FROM drivers;"
psql -d ride_sharing -c "SELECT COUNT(*) FROM driver_locations;"
```

Should both return `0`.

---

## Quick Commands Reference

```bash
# Delete all drivers (keeps user accounts)
node clear-drivers.js

# Delete all drivers + user accounts (edit script first)
# Uncomment lines 89-93 in clear-drivers.js
node clear-drivers.js

# Create test users
node create-test-user.js

# Check database
psql -d ride_sharing -c "SELECT id, email, role FROM users WHERE role = 'DRIVER';"
psql -d ride_sharing -c "SELECT * FROM drivers;"
```

---

## Safety Notes

⚠️ **Before running deletion:**
- Make sure backend is stopped (no active trips)
- Backup database if needed: `pg_dump ride_sharing > backup.sql`
- Test in development first

✅ **Safe because:**
- Uses transactions (rollback on error)
- Deletes in correct order
- Shows what will be deleted first
- Can be easily undone with backup

---

## Troubleshooting

### Error: "update or delete on table violates foreign key constraint"

**Solution:** The script deletes in the correct order. If you see this, you may have custom foreign keys. Run:

```sql
-- Temporarily disable foreign keys
SET CONSTRAINTS ALL DEFERRED;

-- Then run deletions
DELETE FROM driver_locations;
DELETE FROM drivers;

-- Re-enable
SET CONSTRAINTS ALL IMMEDIATE;
```

### Error: "database does not exist"

**Solution:** Check your `.env` file:
```bash
cat .env | grep DB_NAME
# Should show: DB_NAME=ride_sharing
```

### Error: "permission denied"

**Solution:** Make script executable:
```bash
chmod +x BE/clear-drivers.js
```

---

**Ready to delete all drivers?** Run: `node clear-drivers.js`

