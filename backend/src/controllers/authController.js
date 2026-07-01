const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} = require('../utils/token');

// POST /api/v1/auth/register
// Self-registration always creates a 'user' role account. Promoting a user
// to 'admin' is intentionally NOT exposed here — see README "Creating an
// admin user" for how to do this safely (seed script or DB-level update).
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const user = await User.create({ name, email, password, role: 'user' });

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  res.status(201).json({
    success: true,
    message: 'User registered successfully.',
    data: { user: user.toSafeJSON(), accessToken, refreshToken },
  });
});

// POST /api/v1/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ where: { email } });
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: { user: user.toSafeJSON(), accessToken, refreshToken },
  });
});

// POST /api/v1/auth/refresh
const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const user = await User.findByPk(payload.sub);
  if (!user) {
    throw new ApiError(401, 'User no longer exists.');
  }

  const accessToken = generateAccessToken(user);
  res.status(200).json({ success: true, data: { accessToken } });
});

// GET /api/v1/auth/me
const me = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user.toSafeJSON() } });
});

module.exports = { register, login, refresh, me };
