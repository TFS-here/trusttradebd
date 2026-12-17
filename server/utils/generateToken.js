const jwt = require('jsonwebtoken');
const env = require('../config/env');

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET || env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return secret;
};

/**
 * Generates a signed JWT for the given user document.
 * Payload is intentionally minimal — never include sensitive data.
 *
 * @param  {Object} user  Mongoose User document
 * @param  {Object} [options] Optional signing overrides (e.g. expiresIn)
 * @returns {string}      Signed JWT string
 */
const generateToken = (user, options = {}) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    getJwtSecret(),
    {
      expiresIn: options.expiresIn || env.JWT_EXPIRES_IN || '7d',
      issuer: 'trusttrade-bd',
    }
  );
};

/**
 * Verifies and decodes a JWT string.
 * Throws JsonWebTokenError or TokenExpiredError on failure.
 *
 * @param  {string} token
 * @returns {Object} decoded payload
 */
const verifyToken = (token) => {
  return jwt.verify(token, getJwtSecret(), {
    issuer: 'trusttrade-bd',
  });
};

module.exports = { generateToken, verifyToken };
