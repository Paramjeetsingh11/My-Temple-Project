const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { db } = require('./db');

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/api/auth/google/callback",
    scope: ["profile", "email"],
    prompt: "select_account" // Force account chooser
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      const email = profile.emails[0].value;
      const googleId = profile.id;
      const name = profile.displayName;

      // Check if user exists
      let [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
      
      if (users.length === 0) {
        // Create user
        const [result] = await db.query(
          'INSERT INTO users (name, email, password, role, is_verified, google_id) VALUES (?, ?, ?, ?, ?, ?)',
          [name, email, `google_${googleId}`, 'user', true, googleId]
        );
        const [newUser] = await db.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
        return done(null, newUser[0]);
      } else {
        // Update google_id if not set and verify
        await db.query('UPDATE users SET google_id = ?, is_verified = true WHERE email = ?', [googleId, email]);
        return done(null, { ...users[0], google_id: googleId, is_verified: true });
      }
    } catch (err) {
      return done(err, null);
    }
  }
));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

module.exports = passport;
