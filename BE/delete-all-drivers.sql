-- Delete all drivers and related data
-- Run this script carefully - it will delete ALL driver data!

BEGIN;

-- 1. Delete all payments related to trips with drivers
DELETE FROM payments
WHERE trip_id IN (
  SELECT id FROM trips WHERE driver_id IS NOT NULL
);

-- 2. Delete all trips
DELETE FROM trips WHERE driver_id IS NOT NULL;

-- 3. Update rides to remove driver assignments
UPDATE rides SET driver_id = NULL WHERE driver_id IS NOT NULL;

-- 4. Delete driver location history
DELETE FROM driver_locations;

-- 5. Delete all drivers
DELETE FROM drivers;

-- 6. Delete user accounts that were drivers (optional - uncomment if you want to delete user accounts too)
-- DELETE FROM users WHERE role = 'DRIVER';

COMMIT;

-- Verify deletion
SELECT COUNT(*) as remaining_drivers FROM drivers;
SELECT COUNT(*) as remaining_driver_locations FROM driver_locations;
SELECT COUNT(*) as rides_with_drivers FROM rides WHERE driver_id IS NOT NULL;

-- Show summary
SELECT 
  (SELECT COUNT(*) FROM drivers) as drivers,
  (SELECT COUNT(*) FROM driver_locations) as driver_locations,
  (SELECT COUNT(*) FROM rides WHERE driver_id IS NOT NULL) as rides_with_drivers,
  (SELECT COUNT(*) FROM trips) as trips,
  (SELECT COUNT(*) FROM users WHERE role = 'DRIVER') as driver_users;

