const { db } = require('../config/db');
const jwt = require('jsonwebtoken');
const TenantAccessModel = require('../models/tenantAccessModel');

const getOptionalUser = (req) => {
  if (req.user) return req.user;
  const authHeader = req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.replace('Bearer ', '') : authHeader;
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'super_secret_jwt_key_123');
  } catch {
    return null;
  }
};

exports.getAllTemples = async (req, res, next) => {
  try {
    const { q } = req.query;
    const currentUser = getOptionalUser(req) || {};
    const { role, id: userId } = currentUser;
    
    let query = 'SELECT * FROM temples';
    let params = [];
    let conditions = [];

    // Search filter
    if (q) {
      conditions.push('(name LIKE ? OR location LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    const userRole = String(role || '').toUpperCase();
    if (userRole === 'TRUSTEE') {
      conditions.push('id IN (SELECT temple_id FROM trustee_temples WHERE trustee_id = ? AND ownership_status = "active")');
      params.push(userId);
    } else if (userRole === 'OPERATOR') {
      conditions.push('id IN (SELECT temple_id FROM operator_assignments WHERE operator_id = ? AND status = "active")');
      params.push(userId);
    } else if (userRole !== 'SUPER_ADMIN' && userRole !== 'ADMIN') {
      conditions.push('status = "published" AND visibility = "public"');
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
      'INSERT INTO temples (name, location, description, image, created_by, trustee_id, status, visibility) VALUES (?, ?, ?, ?, ?, ?, "published", "public")',
      [name, location, description, image, req.user.id, req.user.id]
    );
    await db.query(
      'INSERT IGNORE INTO trustee_temples (trustee_id, temple_id) VALUES (?, ?)',
      [req.user.id, result.insertId]
    ).catch(() => {});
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

    const userRole = String(req.user.role || '').toUpperCase();
    if (userRole === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(req.user.id, id);
      if (!ownsTemple) {
        return res.status(403).json({ success: false, message: 'Unauthorized: temple is outside your trustee ecosystem' });
      }
    }
    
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
    const userRole = String(req.user.role || '').toUpperCase();
    if (userRole === 'TRUSTEE') {
      const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(req.user.id, id);
      if (!ownsTemple) {
        return res.status(403).json({ success: false, message: 'Unauthorized: temple is outside your trustee ecosystem' });
      }
    }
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
