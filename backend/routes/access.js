const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Rate limiting for secret key attempts (5 attempts per 15 minutes)
const accessLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: { error: 'Too many access attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * POST /api/access
 * Verify secret key and issue JWT token
 */
router.post('/access', accessLimiter, async (req, res) => {
  const { secretKey } = req.body;

  if (!secretKey) {
    return res.status(400).json({ error: 'Secret key is required' });
  }

  const validSecretKey = process.env.SECRET_KEY || 'change-this-secret-key';

  if (secretKey !== validSecretKey) {
    return res.status(401).json({ error: 'Invalid secret key' });
  }

  // Generate JWT token (valid for 7 days)
  const token = jwt.sign(
    { authenticated: true, timestamp: Date.now() },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  // Set httpOnly cookie
  res.cookie('authToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({ success: true, message: 'Access granted' });
});

/**
 * POST /api/logout
 * Clear authentication cookie
 */
router.post('/logout', (req, res) => {
  res.clearCookie('authToken');
  res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;

