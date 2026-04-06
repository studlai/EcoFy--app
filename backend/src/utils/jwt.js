// jwt.js
// handles generating and verifying JWT tokens for both regular users and admins
// access tokens are short lived (15 min), refresh tokens last 7 days
// the isAdmin flag changes the payload structure (adminId vs userId)

const jwt = require("jsonwebtoken");

const generateAccessToken = (id, email, isAdmin = false) => {
  const payload = isAdmin ? { adminId: id, email } : { userId: id, email };

  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRY || "15m",
  });
};

/**
 * Generate refresh token (7 days)
 * @param {number} id - User ID or Admin ID
 * @param {string} email - User/Admin email
 * @param {boolean} isAdmin - Whether this is an admin token
 */
const generateRefreshToken = (id, email, isAdmin = false) => {
  const payload = isAdmin ? { adminId: id, email } : { userId: id, email };

  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRY || "7d",
  });
};

/**
 * Verify access token
 */
const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch (error) {
    throw new Error("Invalid or expired access token");
  }
};

/**
 * Verify refresh token
 */
const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    throw new Error("Invalid or expired refresh token");
  }
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
