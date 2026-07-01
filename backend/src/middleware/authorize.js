const ApiError = require('../utils/ApiError');

// Usage: authorize('admin') or authorize('admin', 'user')
// Must run after `authenticate`, which attaches req.user.
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(403, `Role '${req.user.role}' is not permitted to perform this action.`)
    );
  }
  next();
};

module.exports = authorize;
