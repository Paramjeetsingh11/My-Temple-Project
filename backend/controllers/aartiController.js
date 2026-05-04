const { db } = require('../config/db');

exports.getAartiByTemple = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM aarti_schedule WHERE temple_id = ?', [req.params.templeId]);
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.addAarti = async (req, res, next) => {
  try {
    const { temple_id, name, time } = req.body;
    await db.query('INSERT INTO aarti_schedule (temple_id, name, time) VALUES (?, ?, ?)', [temple_id, name, time]);
    res.status(201).json({ message: 'Aarti added successfully' });
  } catch (err) {
    next(err);
  }
};
