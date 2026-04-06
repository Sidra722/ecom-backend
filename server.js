require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./src/routes/authRoutes');
const productRoutes = require('./src/routes/productRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const userRoutes = require('./src/routes/userRoutes');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

/** Azure Cosmos DB for MongoDB or local Mongo — either name is accepted */
const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const DB_SERVER_SELECTION_TIMEOUT_MS = Number(process.env.DB_SERVER_SELECTION_TIMEOUT_MS || 15000);
const DB_SOCKET_TIMEOUT_MS = Number(process.env.DB_SOCKET_TIMEOUT_MS || 45000);

// Do not queue model operations when Mongo is unavailable.
mongoose.set('bufferCommands', false);

function buildCorsOptions() {
  const fromEnv = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    ...fromEnv,
  ];

  return {
    origin(origin, callback) {
      // Non-browser or same-origin tools (no Origin header)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      console.warn('[CORS] Blocked origin:', origin);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}

app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message: 'Database is not connected',
      mongoState: mongoose.connection.readyState,
    });
  }
  return next();
});

app.get('/', (req, res) => {
  res.json({ message: 'Ecommerce API is running', health: '/api/health' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);

mongoose.connection.on('connected', () => {
  console.log('MongoDB connected');
});
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});
mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

async function start() {
  if (!MONGODB_URI) {
    console.error('Missing MONGODB_URI or MONGO_URI in environment');
    process.exit(1);
  }

  if (!process.env.CORS_ORIGINS) {
    console.warn(
      '[CORS] CORS_ORIGINS is not set — set it in Azure to your Static Web App URL(s), e.g. https://your-app.azurestaticapps.net'
    );
  }

  const sanitizedUri = MONGODB_URI.replace(/\/\/([^:/]+):([^@]+)@/, '//$1:***@');
  console.log(`[Mongo] Connecting (${NODE_ENV}) using URI: ${sanitizedUri}`);

  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: DB_SERVER_SELECTION_TIMEOUT_MS,
    socketTimeoutMS: DB_SOCKET_TIMEOUT_MS,
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
