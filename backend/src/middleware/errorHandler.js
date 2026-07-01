const ApiError = require('../utils/ApiError');

// 404 handler for unmatched routes
const notFound = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Centralized error handler — every controller/middleware error lands here.
// Keeps response shape consistent: { success, message, details? , stack? }
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let { statusCode, message, details } = err;

  // Sequelize-specific error translation
  if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    message = 'A record with these unique fields already exists.';
    details = err.errors?.map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'SequelizeValidationError') {
    statusCode = 422;
    message = 'Validation failed.';
    details = err.errors?.map((e) => ({ field: e.path, message: e.message }));
  }

  if (!(err instanceof ApiError) && !statusCode) {
    statusCode = 500;
    message = process.env.NODE_ENV === 'production' ? 'Internal server error.' : err.message;
  }

  statusCode = statusCode || 500;

  const response = {
    success: false,
    message: message || 'Something went wrong.',
  };
  if (details) response.details = details;
  if (process.env.NODE_ENV === 'development' && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = { notFound, errorHandler };
