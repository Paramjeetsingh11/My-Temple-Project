const { db } = require('../config/db');

exports.getAartiByTemple = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM aarti_schedule WHERE temple_id = ?', [req.params.templeId]);
    res.json({
      success: true,
      message: "Aarti schedule retrieved successfully",
      data: rows
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch aarti schedule",
      error: err.message
    });
  }
};

exports.addAarti = async (req, res, next) => {
  try {
    const { temple_id, name, time } = req.body;
    await db.query('INSERT INTO aarti_schedule (temple_id, name, time) VALUES (?, ?, ?)', [temple_id, name, time]);
    res.status(201).json({ 
      success: true,
      message: 'Aarti added successfully' 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to add aarti",
      error: err.message
    });
  }
};
