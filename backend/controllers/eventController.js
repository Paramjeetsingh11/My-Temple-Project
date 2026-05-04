const { db } = require('../config/db');

exports.getEventsByTemple = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM events WHERE temple_id = ?', [req.params.templeId]);
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.addEvent = async (req, res, next) => {
  try {
    const { temple_id, name, date, description, image } = req.body;
    await db.query('INSERT INTO events (temple_id, name, date, description, image) VALUES (?, ?, ?, ?, ?)', [temple_id, name, date, description, image]);
    res.status(201).json({ message: 'Event added successfully' });
  } catch (err) {
    next(err);
  }
};
