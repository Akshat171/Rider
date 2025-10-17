const Queue = require('bull');
const driverRepository = require('../../repositories/driverRepository');
const redisClient = require('../../config/redis');

// Batch configuration
const BATCH_SIZE = 50; // Max locations per batch
const BATCH_INTERVAL = 5000; // 5 seconds
let locationBatch = [];
let batchTimer = null;

// Create location history queue
const locationHistoryQueue = new Queue('location-history', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000
    },
    removeOnComplete: true,
    removeOnFail: false
  }
});

// Batch insert function
async function flushLocationBatch() {
  if (locationBatch.length === 0) return;
  
  const batchToInsert = [...locationBatch];
  locationBatch = [];
  
  try {
    console.log(`📦 Batch inserting ${batchToInsert.length} location records`);
    await driverRepository.batchInsertLocationHistory(batchToInsert);
    console.log(`✅ Batch insert completed: ${batchToInsert.length} records`);
  } catch (error) {
    console.error('❌ Batch insert failed:', error);
    // Re-add failed items back to batch for retry
    locationBatch.push(...batchToInsert);
  }
}

// Start batch timer
function startBatchTimer() {
  if (batchTimer) {
    clearInterval(batchTimer);
  }
  
  batchTimer = setInterval(async () => {
    if (locationBatch.length > 0) {
      await flushLocationBatch();
    }
  }, BATCH_INTERVAL);
}

// Start the timer
startBatchTimer();

// Process location history jobs (now adds to batch)
locationHistoryQueue.process(async (job) => {
  const { driverId, locationData } = job.data;
  
  try {
    // Add to batch
    locationBatch.push({
      driver_id: driverId,
      ...locationData
    });
    
    // Flush if batch size reached
    if (locationBatch.length >= BATCH_SIZE) {
      await flushLocationBatch();
    }
    
    return { success: true, driverId };
  } catch (error) {
    console.error('Location history job failed:', error);
    throw error; // Will trigger retry
  }
});

// Event handlers
locationHistoryQueue.on('completed', (job, result) => {
  console.log(`✅ Location history saved for driver: ${result.driverId}`);
});

locationHistoryQueue.on('failed', (job, err) => {
  console.error(`❌ Location history job ${job.id} failed:`, err.message);
});

locationHistoryQueue.on('stalled', (job) => {
  console.warn(`⚠️ Location history job ${job.id} stalled`);
});

// Add location to queue
async function queueLocationHistory(driverId, locationData) {
  try {
    await locationHistoryQueue.add(
      { driverId, locationData },
      {
        jobId: `location-${driverId}-${Date.now()}`, // Unique job ID
        priority: 1
      }
    );
    console.log(`📍 Queued location history for driver: ${driverId}`);
  } catch (error) {
    console.error('Failed to queue location history:', error);
    // Fallback to direct insert if queue fails
    await driverRepository.insertLocationHistory(driverId, locationData);
  }
}

// Graceful shutdown
async function closeQueue() {
  // Clear timer
  if (batchTimer) {
    clearInterval(batchTimer);
    batchTimer = null;
  }
  
  // Flush any remaining locations
  if (locationBatch.length > 0) {
    console.log(`Flushing ${locationBatch.length} remaining location records...`);
    await flushLocationBatch();
  }
  
  await locationHistoryQueue.close();
  console.log('Location history queue closed');
}

module.exports = {
  locationHistoryQueue,
  queueLocationHistory,
  closeQueue
};

