require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('../swagger.json');

const v1Routes = require('./routes/v1');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// --- Security & core middleware -------------------------------------------------
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '10kb' })); // body size limit mitigates payload abuse
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Global rate limiter — protects against brute force / abuse.
// Tighter limits can be layered on specific routes (e.g. /auth/login) if needed.
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api', limiter);

// --- Health check -----------------------------------------------------------
app.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'API is healthy.', timestamp: new Date() });
});

// --- API docs -----------------------------------------------------------
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// --- Versioned API routes ----------------------------------------------------
// New versions (v2, v3...) can be added under /api/v2 etc. without touching v1.
app.use('/api/v1', v1Routes);

// --- 404 + centralized error handling ----------------------------------------
app.use(notFound);
app.use(errorHandler);

module.exports = app;
