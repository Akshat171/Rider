const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const database = require('../config/database');
const driverRepository = require('../repositories/driverRepository');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { HttpStatus, UserRole, DriverStatus } = require('../config/constants');

class AuthController {
  /**
   * POST /v1/auth/register - Register new user (Rider or Driver)
   */
  register = asyncHandler(async (req, res) => {
    const {
      email,
      phone,
      password,
      first_name,
      last_name,
      role, // 'RIDER' or 'DRIVER'
      // Driver specific fields
      license_number,
      vehicle_tier,
      vehicle_make,
      vehicle_model,
      vehicle_year,
      vehicle_plate
    } = req.body;

    // Validate role
    if (!Object.values(UserRole).includes(role)) {
      throw new AppError('Invalid role. Must be RIDER or DRIVER', HttpStatus.BAD_REQUEST);
    }

    // Check if user already exists
    const existingUser = await database.query(
      'SELECT id FROM users WHERE email = $1 OR phone = $2',
      [email, phone]
    );

    if (existingUser.rows.length > 0) {
      throw new AppError('User with this email or phone already exists', HttpStatus.CONFLICT);
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 10);

    // Start transaction
    const result = await database.transaction(async (client) => {
      // Create user
      const userResult = await client.query(
        `INSERT INTO users (email, phone, password_hash, first_name, last_name, role)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, email, phone, first_name, last_name, role, created_at`,
        [email, phone, password_hash, first_name, last_name, role]
      );

      const user = userResult.rows[0];
      let driver = null;

      // If driver, create driver profile
      if (role === UserRole.DRIVER) {
        if (!license_number || !vehicle_tier || !vehicle_plate) {
          throw new AppError('Driver registration requires license_number, vehicle_tier, and vehicle_plate', HttpStatus.BAD_REQUEST);
        }

        const driverResult = await client.query(
          `INSERT INTO drivers (user_id, license_number, vehicle_tier, vehicle_make, vehicle_model, vehicle_year, vehicle_plate, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id, user_id, license_number, vehicle_tier, vehicle_make, vehicle_model, vehicle_year, vehicle_plate, status, rating, total_trips`,
          [user.id, license_number, vehicle_tier, vehicle_make, vehicle_model, vehicle_year, vehicle_plate, DriverStatus.OFFLINE]
        );
        
        driver = driverResult.rows[0];
      }

      return { user, driver };
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId: result.user.id, role: result.user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Prepare response data
    const responseData = {
      user: {
        id: result.user.id,
        email: result.user.email,
        phone: result.user.phone,
        first_name: result.user.first_name,
        last_name: result.user.last_name,
        role: result.user.role
      },
      token
    };

    // Add driver data if user is a driver
    if (result.driver) {
      responseData.driver = {
        driver_id: result.driver.id,
        vehicle_tier: result.driver.vehicle_tier,
        vehicle: `${result.driver.vehicle_make || ''} ${result.driver.vehicle_model || ''}`.trim(),
        vehicle_plate: result.driver.vehicle_plate,
        rating: result.driver.rating,
        total_trips: result.driver.total_trips
      };
    }

    res.status(HttpStatus.CREATED).json({
      success: true,
      message: `${role} registered successfully`,
      data: responseData
    });
  });

  /**
   * POST /v1/auth/login - Login user
   */
  login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    // Find user
    const userResult = await database.query(
      `SELECT id, email, phone, password_hash, first_name, last_name, role, is_active
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (userResult.rows.length === 0) {
      throw new AppError('Invalid email or password', HttpStatus.UNAUTHORIZED);
    }

    const user = userResult.rows[0];

    // Check if user is active
    if (!user.is_active) {
      throw new AppError('Account is deactivated', HttpStatus.FORBIDDEN);
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', HttpStatus.UNAUTHORIZED);
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // If driver, get driver details and update status to online
    let driverDetails = null;
    if (user.role === UserRole.DRIVER) {
      const driver = await driverRepository.findByUserId(user.id);
      if (driver) {
        // Set driver status to ONLINE when they login
        await driverRepository.updateStatus(driver.id, DriverStatus.ONLINE);
        driverDetails = {
          driver_id: driver.id,
          vehicle_tier: driver.vehicle_tier,
          vehicle: `${driver.vehicle_make} ${driver.vehicle_model}`,
          vehicle_plate: driver.vehicle_plate,
          rating: driver.rating,
          total_trips: driver.total_trips
        };
      }
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          first_name: user.first_name,
          last_name: user.last_name,
          role: user.role
        },
        driver: driverDetails,
        token
      }
    });
  });

  /**
   * POST /v1/auth/logout - Logout user (mainly for drivers to go offline)
   * Works with optionalAuth - if authenticated, updates driver status
   */
  logout = asyncHandler(async (req, res) => {
    // req.user may be undefined if no token provided (optionalAuth)
    if (req.user) {
      const { userId, role } = req.user;

      // If driver, set status to OFFLINE
      if (role === UserRole.DRIVER) {
        const driver = await driverRepository.findByUserId(userId);
        if (driver) {
          await driverRepository.updateStatus(driver.id, DriverStatus.OFFLINE);
        }
      }
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Logout successful'
    });
  });

  /**
   * GET /v1/auth/me - Get current user profile
   */
  getProfile = asyncHandler(async (req, res) => {
    const { userId, role } = req.user;

    const userResult = await database.query(
      `SELECT id, email, phone, first_name, last_name, role, is_active, created_at
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      throw new AppError('User not found', HttpStatus.NOT_FOUND);
    }

    const user = userResult.rows[0];
    let driverDetails = null;

    if (role === UserRole.DRIVER) {
      const driver = await driverRepository.findByUserId(userId);
      if (driver) {
        driverDetails = {
          driver_id: driver.id,
          license_number: driver.license_number,
          vehicle_tier: driver.vehicle_tier,
          vehicle_make: driver.vehicle_make,
          vehicle_model: driver.vehicle_model,
          vehicle_year: driver.vehicle_year,
          vehicle_plate: driver.vehicle_plate,
          status: driver.status,
          rating: driver.rating,
          total_trips: driver.total_trips,
          acceptance_rate: driver.acceptance_rate,
          is_verified: driver.is_verified
        };
      }
    }

    res.status(HttpStatus.OK).json({
      success: true,
      data: {
        user,
        driver: driverDetails
      }
    });
  });
}

module.exports = new AuthController();
