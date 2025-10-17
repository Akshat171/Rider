const Redis = require('ioredis');
require('dotenv').config();

class RedisClient {
  constructor() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0'),
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
    });

    this.client.on('connect', () => {
      console.log('✅ Redis connected');
    });

    this.client.on('error', (err) => {
      console.error('❌ Redis error:', err.message);
    });

    this.client.on('close', () => {
      console.log('Redis connection closed');
    });
  }

  getClient() {
    return this.client;
  }

  // Helper methods for common operations
  async get(key) {
    return await this.client.get(key);
  }

  async set(key, value, ttl = null) {
    if (ttl) {
      return await this.client.set(key, value, 'EX', ttl);
    }
    return await this.client.set(key, value);
  }

  async setJSON(key, value, ttl = null) {
    return await this.set(key, JSON.stringify(value), ttl);
  }

  async getJSON(key) {
    const data = await this.get(key);
    return data ? JSON.parse(data) : null;
  }

  async del(key) {
    return await this.client.del(key);
  }

  async exists(key) {
    return await this.client.exists(key);
  }

  // Geospatial operations for driver locations
  async geoAdd(key, longitude, latitude, member) {
    return await this.client.geoadd(key, longitude, latitude, member);
  }

  async geoRadius(key, longitude, latitude, radius, unit = 'km') {
    return await this.client.georadius(key, longitude, latitude, radius, unit);
  }

  async geoRadiusWithDist(key, longitude, latitude, radius, unit = 'km') {
    return await this.client.georadius(key, longitude, latitude, radius, unit, 'WITHDIST');
  }

  async geoRemove(key, member) {
    return await this.client.zrem(key, member);
  }

  // Pattern-based deletion
  async deletePattern(pattern) {
    const keys = await this.client.keys(pattern);
    if (keys.length > 0) {
      return await this.client.del(...keys);
    }
    return 0;
  }

  async close() {
    await this.client.quit();
  }
}

// Singleton instance
const redisClient = new RedisClient();
module.exports = redisClient;