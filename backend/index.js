require('dotenv').config();
const express = require('express');
const cors = require('cors');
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


const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const favoriteRoutes = require('./routes/favorites');

const session = require('express-session');
const app = express();


// Security Hardening
app.use(helmet());
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // increased for verification
  message: { error: 'Too many requests, please try again later.' }
});

app.use('/api/', limiter);

app.use(cors());
app.use(express.json());

// Session configuration for Passport
app.use(session({
  secret: process.env.SESSION_SECRET || 'tirtha_kshetra_session_secret_99',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true if using HTTPS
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

app.get('/', (req, res) => res.send('Tirtha Kshetra API Running'));



// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!', details: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
