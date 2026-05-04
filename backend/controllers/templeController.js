const { db } = require('../config/db');

exports.getAllTemples = async (req, res, next) => {
  try {
    const { q } = req.query;
    let query = 'SELECT * FROM temples';
    let params = [];

    if (q) {
      query += ' WHERE name LIKE ? OR location LIKE ?';
      params.push(`%${q}%`, `%${q}%`);
    }

    query += ' ORDER BY created_at DESC';
    const [temples] = await db.query(query, params);
    res.json(temples);
  } catch (err) {
    next(err);
  }
};

exports.getTempleById = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM temples WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Temple not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.getRoomsByTemple = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM rooms WHERE temple_id = ?', [req.params.id]);
    res.json(rows);
  } catch (err) {
    next(err);
  }
};


exports.createTemple = async (req, res, next) => {
  try {
    const { name, location, description, image } = req.body;
    const [result] = await db.query(
      'INSERT INTO temples (name, location, description, image, created_by) VALUES (?, ?, ?, ?, ?)',
      [name, location, description, image, req.user.id]
    );
    res.status(201).json({ id: result.insertId, name, location, description, image });
  } catch (err) {
    next(err);
  }
};

exports.updateTemple = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, location, description, image } = req.body;
    
    await db.query(
      'UPDATE temples SET name = ?, location = ?, description = ?, image = ? WHERE id = ?',
      [name, location, description, image, id]
    );
    res.json({ id, name, location, description, image });
  } catch (err) {
    next(err);
  }
};

exports.uploadTempleMedia = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const imageUrl = req.file.path || req.file.secure_url;
    
    await db.query(
      'UPDATE temples SET image = ? WHERE id = ?',
      [imageUrl, id]
    );

    res.json({ success: true, imageUrl });
  } catch (err) {
    next(err);
  }
};
