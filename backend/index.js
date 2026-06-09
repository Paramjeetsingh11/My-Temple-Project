require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const passport = require('passport');
require('./config/passport');
const { db } = require('./config/db');

const authRoutes = require('./routes/auth');
const templeRoutes = require('./routes/temples');
const bookingRoutes = require('./routes/bookings');
const donationRoutes = require('./routes/donations');
const approvalRoutes = require('./routes/approvals');
const statsRoutes = require('./routes/stats');
const userRoutes = require('./routes/users');
const notificationRoutes = require('./routes/notifications');
const aartiRoutes = require('./routes/aarti');
const eventRoutes = require('./routes/events');
const contentSubmissionRoutes = require('./routes/contentSubmissions');
const trusteeApplicationRoutes = require('./routes/trusteeApplications');
const trusteeRoutes = require('./routes/trustee');
const operatorRoutes = require('./routes/operator');
const superAdminRoutes = require('./routes/superAdmin');
const workflowRoutes = require('./routes/workflow');
const templeContentGovernanceRoutes = require('./routes/templeContentGovernance');
const publicRoutes = require('./routes/public');
const publishedContentRoutes = require('./routes/publishedContent');
const mediaRoutes = require('./routes/media');
const verificationRoutes = require('./routes/verifications');
const { verifyEmailService } = require('./utils/emailService');


const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const favoriteRoutes = require('./routes/favorites');

const session = require('express-session');
const app = express();


// Security Hardening
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' } // Allow serving uploaded images cross-origin
}));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Detailed Request Logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const userEmail = req.user?.email || 'Guest';
    const userRole = req.user?.role || 'N/A';
    console.log(`[API LOG] ${req.method} ${req.originalUrl} | Status: ${res.statusCode} | User: ${userEmail} (${userRole}) | Duration: ${duration}ms`);
  });
  next();
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // increased for verification
  message: { error: 'Too many requests, please try again later.' }
});

app.use('/api/', limiter);

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:8082',
  'http://localhost:8083',
  'http://localhost:8084',
  'http://localhost:8085'
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);
    
    if (
      allowedOrigins.includes(origin) || 
      origin.startsWith('exp://') ||
      /^http:\/\/(192\.168|10|172\.(1[6-9]|2[0-9]|3[0-1]))\.\d{1,3}\.\d{1,3}:\d+$/.test(origin)
    ) {
      callback(null, true);
    } else {
      console.log('CORS Blocked Origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Session configuration for Passport
const isProduction = process.env.NODE_ENV === 'production';
app.use(session({
  secret: process.env.SESSION_SECRET || 'tirtha_kshetra_session_secret_99',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: isProduction, // true in production (requires HTTPS)
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

app.use(passport.initialize());
app.use(passport.session());



app.use('/api/auth', authRoutes);
app.use('/api/temples', templeRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/aarti', aartiRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/content-submissions', contentSubmissionRoutes);
app.use('/api/trustee-applications', trusteeApplicationRoutes);
app.use('/api/trustee', trusteeRoutes);
app.use('/api/operator', operatorRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/temple-content', templeContentGovernanceRoutes);
app.use('/api/published-content', publishedContentRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/verifications', verificationRoutes);
app.use('/api/public', publicRoutes);

app.get('/', (req, res) => res.send('Tirtha Kshetra API Running'));



// Error handling middleware — never expose stack traces in production
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.stack);
  const isProduction = process.env.NODE_ENV === 'production';
  res.status(err.status || 500).json({
    success: false,
    error: 'Something went wrong',
    // Only include message details in non-production environments
    ...(isProduction ? {} : { details: err.message })
  });
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, '0.0.0.0', (error) => {
  if (error) {
    console.error(`[SERVER] Failed to bind port ${PORT}:`, error.code || error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`Server running on port ${PORT} (bound to 0.0.0.0)`);
  verifyEmailService();
});

module.exports = { app, server };
