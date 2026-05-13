const { db } = require('../config/db');

exports.getEventsByTemple = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM events WHERE temple_id = ?', [req.params.templeId]);
    res.json({
      success: true,
      message: "Events retrieved successfully",
      data: rows
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch events",
      error: err.message
    });
  }
};

exports.addEvent = async (req, res, next) => {
  try {
    const { temple_id, name, date, description, image } = req.body;
    await db.query('INSERT INTO events (temple_id, name, date, description, image) VALUES (?, ?, ?, ?, ?)', [temple_id, name, date, description, image]);
    res.status(201).json({ 
      success: true,
      message: 'Event added successfully' 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to add event",
      error: err.message
    });
  }
};
