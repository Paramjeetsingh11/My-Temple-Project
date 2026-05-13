const { db } = require('../config/db');

exports.getAllTemples = async (req, res, next) => {
  try {
    const { q } = req.query;
    const { role, id: userId } = req.user || {};
    
    let query = 'SELECT * FROM temples';
    let params = [];
    let conditions = [];

    // Search filter
    if (q) {
      conditions.push('(name LIKE ? OR location LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    // Role-based assignment filter (admin sees all, trustee/operator see assigned)
    if (role === 'trustee' || role === 'operator') {
      conditions.push('id IN (SELECT temple_id FROM temple_assignments WHERE user_id = ?)');
      params.push(userId);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY created_at DESC';
    const [temples] = await db.query(query, params);
    
    res.json({
      success: true,
      message: "Temples retrieved successfully",
      data: temples
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch temples",
      error: err.message
    });
  }
};

exports.getTempleById = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM temples WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Temple not found' 
      });
    }
    res.json({
      success: true,
      message: "Temple details retrieved",
      data: rows[0]
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch temple details",
      error: err.message
    });
  }
};

exports.getRoomsByTemple = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM rooms WHERE temple_id = ?', [req.params.id]);
    res.json({
      success: true,
      message: "Rooms retrieved successfully",
      data: rows
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch rooms",
      error: err.message
    });
  }
};


exports.createTemple = async (req, res, next) => {
  try {
    const { name, location, description, image } = req.body;
    const [result] = await db.query(
      'INSERT INTO temples (name, location, description, image, created_by) VALUES (?, ?, ?, ?, ?)',
      [name, location, description, image, req.user.id]
    );
    res.status(201).json({ 
      success: true,
      message: "Temple created successfully",
      data: { id: result.insertId, name, location, description, image } 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to create temple",
      error: err.message
    });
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
    res.json({ 
      success: true,
      message: "Temple updated successfully",
      data: { id, name, location, description, image } 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to update temple",
      error: err.message
    });
  }
};

exports.uploadTempleMedia = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const imageUrl = req.file.path || req.file.secure_url;
    
    await db.query(
      'UPDATE temples SET image = ? WHERE id = ?',
      [imageUrl, id]
    );

    res.json({ 
      success: true, 
      message: "Image uploaded successfully",
      data: { imageUrl } 
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to upload image",
      error: err.message
    });
  }
};
