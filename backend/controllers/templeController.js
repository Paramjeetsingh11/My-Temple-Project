const { db } = require('../config/db');
const jwt = require('jsonwebtoken');
const TenantAccessModel = require('../models/tenantAccessModel');
const AuditService = require('../services/auditService');

const normalizeRole = (role) => String(role || '').toUpperCase();

const createSlug = (name) => String(name || '')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 240);

const normalizeCoordinate = (value, label) => {
  if (value === null || value === undefined) return null;

  const normalized = String(value).trim();
  if (!normalized) return null;

  const numberValue = Number(normalized);
  if (!Number.isFinite(numberValue)) {
    const error = new Error(`${label} must be a valid number`);
    error.statusCode = 400;
    throw error;
  }

  return numberValue;
};

const normalizeTempleStatus = (status) => {
  const map = {
    draft: 'DRAFT',
    pending_review: 'PENDING_APPROVAL',
    published: 'ACTIVE',
    archived: 'ARCHIVED'
  };
  return map[String(status || '').toLowerCase()] || status || 'DRAFT';
};

const isPublishedPublicTemple = (temple) =>
  normalizeTempleStatus(temple?.status) === 'ACTIVE' && temple?.visibility === 'public';

const isStaffRole = (role) => ['SUPER_ADMIN', 'ADMIN', 'TRUSTEE', 'OPERATOR'].includes(normalizeRole(role));

const toDbStatus = (status) => {
  if (status === 'DRAFT') return 'draft';
  if (status === 'ARCHIVED') return 'archived';
  return status;
};

const getTemple = async (identifier) => {
  const isNumericId = /^\d+$/.test(String(identifier || ''));
  const [rows] = await db.query(
    `SELECT t.*, u.name AS owner_trustee_name, u.email AS owner_trustee_email
     FROM temples t
     LEFT JOIN users u ON u.id = t.owner_trustee_id
     WHERE ${isNumericId ? 't.id = ?' : 't.slug = ?'}
     LIMIT 1`,
    [identifier]
  );
  return rows[0] || null;
};

const requireTempleAccess = async (req, res, templeId, action = 'access') => {
  const role = normalizeRole(req.user?.role);
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') return true;

  if (role === 'TRUSTEE') {
    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(req.user.id, templeId);
    if (ownsTemple) return true;
  }

  if (role === 'OPERATOR') {
    const isAssigned = await TenantAccessModel.isOperatorAssigned(req.user.id, templeId);
    if (isAssigned && action === 'view') return true;
  }

  res.status(403).json({ success: false, message: 'Unauthorized: temple is outside your permitted scope' });
  return false;
};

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

const toPublicTemple = (temple) => ({
  id: temple.id,
  name: temple.name,
  slug: temple.slug,
  location: temple.location,
  district: temple.district,
  state: temple.state,
  country: temple.country,
  description: temple.description,
  history: temple.history,
  image: temple.image,
  latitude: temple.latitude,
  longitude: temple.longitude,
  rating: temple.rating,
  visitors: temple.visitors,
  timings: temple.timings,
  facilities: temple.facilities,
  rules: temple.rules,
  contact_information: temple.contact_information,
  announcements: temple.announcements,
  images_metadata: temple.images_metadata,
  tag: temple.tag,
  status: temple.status,
  visibility: temple.visibility,
  published_at: temple.published_at,
  lifecycle_status: normalizeTempleStatus(temple.status),
  verification_status: temple.verification_status || 'PENDING_ASSIGNMENT',
  verified_temple: temple.verification_status === 'VERIFIED'
});

const toTenantTemple = (temple) => ({
  ...temple,
  lifecycle_status: normalizeTempleStatus(temple.status)
});

exports.getAllTemples = async (req, res, next) => {
  try {
    const { q } = req.query;
    const currentUser = getOptionalUser(req) || {};
    const { role, id: userId } = currentUser;
    const publicView = !isStaffRole(role);
    
    let query = `SELECT t.*, u.name AS owner_trustee_name, u.email AS owner_trustee_email
                 FROM temples t
                 LEFT JOIN users u ON u.id = t.owner_trustee_id`;
    let params = [];
    let conditions = [];

    // Search filter
    if (q) {
      conditions.push('(name LIKE ? OR location LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    const userRole = normalizeRole(role);
    if (userRole === 'TRUSTEE') {
      conditions.push('(t.owner_trustee_id = ? OR EXISTS (SELECT 1 FROM trustee_temples tt WHERE tt.temple_id = t.id AND tt.trustee_id = ? AND tt.ownership_status IN ("active", "ACTIVE")))');
      params.push(userId);
      params.push(userId);
    } else if (userRole === 'OPERATOR') {
      conditions.push('t.id IN (SELECT temple_id FROM operator_assignments WHERE operator_id = ? AND status = "active")');
      params.push(userId);
    } else if (publicView) {
      conditions.push('t.status IN ("published", "ACTIVE") AND t.visibility = "public"');
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.created_at DESC';
    const [temples] = await db.query(query, params);
    
    res.json({
      success: true,
      message: "Temples retrieved successfully",
      data: temples.map((temple) => publicView ? toPublicTemple(temple) : toTenantTemple(temple))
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
    const temple = await getTemple(req.params.id);
    if (!temple) {
      return res.status(404).json({ 
        success: false, 
        message: 'Temple not found' 
      });
    }
    const currentUser = getOptionalUser(req);
    const publicView = !isStaffRole(currentUser?.role);

    if (currentUser && !publicView) {
      req.user = currentUser;
      const allowed = await requireTempleAccess(req, res, temple.id, 'view');
      if (!allowed) return;
    } else if (!isPublishedPublicTemple(temple)) {
      return res.status(403).json({ success: false, message: 'Temple is not publicly available' });
    }
    res.json({
      success: true,
      message: "Temple details retrieved",
      data: publicView ? toPublicTemple(temple) : toTenantTemple(temple)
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
    const {
      name,
      location,
      description = null,
      image = null,
      district = null,
      state = null,
      country = 'India',
      latitude = null,
      longitude = null
    } = req.body;
    const normalizedLatitude = normalizeCoordinate(latitude, 'Latitude');
    const normalizedLongitude = normalizeCoordinate(longitude, 'Longitude');
    console.log('[TEMPLE] Coordinate normalization', {
      latitudeProvided: latitude !== null && latitude !== undefined && String(latitude).trim() !== '',
      longitudeProvided: longitude !== null && longitude !== undefined && String(longitude).trim() !== ''
    });

    const slug = createSlug(req.body.slug || name);
    const [result] = await db.query(
      `INSERT INTO temples
       (name, slug, location, district, state, country, description, image, latitude, longitude,
        created_by, trustee_id, owner_trustee_id, ownership_status, status, visibility)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'draft', 'private')`,
      [name, slug, location, district, state, country, description, image, normalizedLatitude, normalizedLongitude, req.user.id, req.user.id, req.user.id]
    );
    await db.query(
      'INSERT IGNORE INTO trustee_temples (trustee_id, temple_id, ownership_status) VALUES (?, ?, "active")',
      [req.user.id, result.insertId]
    ).catch(() => {});
    await AuditService.logAction({
      actorId: req.user.id,
      actorRole: normalizeRole(req.user.role),
      actionType: 'TEMPLE_CREATED',
      entityType: 'temple',
      entityId: result.insertId,
      metadata: { ownerTrusteeId: req.user.id, status: 'DRAFT' }
    });
    res.status(201).json({ 
      success: true,
      message: "Temple created successfully",
      data: { id: result.insertId, name, slug, location, description, image, owner_trustee_id: req.user.id, status: 'DRAFT' } 
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.statusCode === 400 ? err.message : "Failed to create temple",
      error: err.message
    });
  }
};

exports.updateTemple = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      name,
      location,
      description = null,
      image = null,
      district = null,
      state = null,
      country = 'India',
      latitude = null,
      longitude = null
    } = req.body;

    const allowed = await requireTempleAccess(req, res, id, 'edit');
    if (!allowed) return;

    const normalizedLatitude = normalizeCoordinate(latitude, 'Latitude');
    const normalizedLongitude = normalizeCoordinate(longitude, 'Longitude');
    console.log('[TEMPLE] Coordinate normalization', {
      templeId: Number(id),
      latitudeProvided: latitude !== null && latitude !== undefined && String(latitude).trim() !== '',
      longitudeProvided: longitude !== null && longitude !== undefined && String(longitude).trim() !== ''
    });
    
    const slug = createSlug(req.body.slug || name);
    await db.query(
      `UPDATE temples
       SET name = ?, slug = ?, location = ?, district = ?, state = ?, country = ?,
           description = ?, image = ?, latitude = ?, longitude = ?
       WHERE id = ?`,
      [name, slug, location, district, state, country, description, image, normalizedLatitude, normalizedLongitude, id]
    );
    await AuditService.logAction({
      actorId: req.user.id,
      actorRole: normalizeRole(req.user.role),
      actionType: 'TEMPLE_UPDATED',
      entityType: 'temple',
      entityId: Number(id),
      metadata: { name, slug }
    });
    res.json({ 
      success: true,
      message: "Temple updated successfully",
      data: { id, name, slug, location, description, image } 
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.statusCode === 400 ? err.message : "Failed to update temple",
      error: err.message
    });
  }
};

exports.uploadTempleMedia = async (req, res, next) => {
  try {
    const { id } = req.params;
    const allowed = await requireTempleAccess(req, res, id, 'edit');
    if (!allowed) return;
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

exports.getMyTemples = async (req, res) => {
  try {
    const temples = await TenantAccessModel.getTrusteeTemples(req.user.id);
    res.json({
      success: true,
      data: temples.map((temple) => ({ ...temple, lifecycle_status: normalizeTempleStatus(temple.status) }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch owned temples', error: err.message });
  }
};

exports.submitTemple = async (req, res) => {
  try {
    const { id } = req.params;
    const allowed = await requireTempleAccess(req, res, id, 'edit');
    if (!allowed) return;

    const temple = await getTemple(id);
    if (!temple) return res.status(404).json({ success: false, message: 'Temple not found' });
    if (normalizeTempleStatus(temple.status) !== 'DRAFT') {
      return res.status(400).json({ success: false, message: 'Only draft temples can be submitted for approval' });
    }

    await db.query('UPDATE temples SET status = "PENDING_APPROVAL" WHERE id = ?', [id]);
    await AuditService.logAction({
      actorId: req.user.id,
      actorRole: normalizeRole(req.user.role),
      actionType: 'TEMPLE_SUBMITTED',
      entityType: 'temple',
      entityId: Number(id),
      metadata: { from: normalizeTempleStatus(temple.status), to: 'PENDING_APPROVAL' }
    });
    res.json({ success: true, message: 'Temple submitted for approval', data: { id: Number(id), status: 'PENDING_APPROVAL' } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to submit temple', error: err.message });
  }
};

const transitionTemple = async ({ req, res, toStatus, actionType, allowedFrom = [] }) => {
  const { id } = req.params;
  const temple = await getTemple(id);
  if (!temple) return res.status(404).json({ success: false, message: 'Temple not found' });

  const fromStatus = normalizeTempleStatus(temple.status);
  if (allowedFrom.length > 0 && !allowedFrom.includes(fromStatus)) {
    return res.status(400).json({ success: false, message: `Cannot transition temple from ${fromStatus} to ${toStatus}` });
  }

  const visibility = toStatus === 'ACTIVE' ? 'public' : temple.visibility;
  await db.query('UPDATE temples SET status = ?, visibility = ? WHERE id = ?', [toDbStatus(toStatus), visibility, id]);
  await AuditService.logAction({
    actorId: req.user.id,
    actorRole: normalizeRole(req.user.role),
    actionType,
    entityType: 'temple',
    entityId: Number(id),
    metadata: { from: fromStatus, to: toStatus }
  });
  return res.json({ success: true, message: `Temple status changed to ${toStatus}`, data: { id: Number(id), status: toStatus } });
};

exports.approveTemple = (req, res) => transitionTemple({
  req,
  res,
  toStatus: 'ACTIVE',
  actionType: 'TEMPLE_APPROVED',
  allowedFrom: ['PENDING_APPROVAL', 'DRAFT']
});

exports.suspendTemple = (req, res) => transitionTemple({
  req,
  res,
  toStatus: 'SUSPENDED',
  actionType: 'TEMPLE_SUSPENDED',
  allowedFrom: ['ACTIVE']
});

exports.archiveTemple = (req, res) => transitionTemple({
  req,
  res,
  toStatus: 'ARCHIVED',
  actionType: 'TEMPLE_ARCHIVED',
  allowedFrom: ['ACTIVE', 'SUSPENDED', 'PENDING_APPROVAL', 'DRAFT']
});

exports.reactivateTemple = (req, res) => transitionTemple({
  req,
  res,
  toStatus: 'ACTIVE',
  actionType: 'TEMPLE_REACTIVATED',
  allowedFrom: ['SUSPENDED']
});

exports.transferTemple = async (req, res) => {
  try {
    const { id } = req.params;
    const { new_owner_trustee_id, owner_trustee_id } = req.body;
    const newOwnerId = Number(new_owner_trustee_id || owner_trustee_id);
    if (!newOwnerId) {
      return res.status(400).json({ success: false, message: 'new_owner_trustee_id is required' });
    }

    const temple = await getTemple(id);
    if (!temple) return res.status(404).json({ success: false, message: 'Temple not found' });

    const [ownerRows] = await db.query('SELECT id, role FROM users WHERE id = ?', [newOwnerId]);
    if (ownerRows.length === 0 || normalizeRole(ownerRows[0].role) !== 'TRUSTEE') {
      return res.status(400).json({ success: false, message: 'New owner must be an existing trustee' });
    }

    const previousOwnerId = temple.owner_trustee_id || temple.trustee_id || await TenantAccessModel.getTrusteeForTemple(id);
    await db.query(
      'UPDATE temples SET owner_trustee_id = ?, trustee_id = ?, ownership_status = "transferred" WHERE id = ?',
      [newOwnerId, newOwnerId, id]
    );
    if (previousOwnerId) {
      await db.query(
        'UPDATE trustee_temples SET ownership_status = "transferred" WHERE temple_id = ? AND trustee_id = ?',
        [id, previousOwnerId]
      );
    }
    await db.query(
      `INSERT INTO trustee_temples (trustee_id, temple_id, ownership_status)
       VALUES (?, ?, 'active')
       ON DUPLICATE KEY UPDATE ownership_status = 'active'`,
      [newOwnerId, id]
    );
    await AuditService.logAction({
      actorId: req.user.id,
      actorRole: normalizeRole(req.user.role),
      actionType: 'TEMPLE_TRANSFERRED',
      entityType: 'temple',
      entityId: Number(id),
      metadata: { previousOwnerId, newOwnerId }
    });
    res.json({ success: true, message: 'Temple ownership transferred', data: { id: Number(id), owner_trustee_id: newOwnerId } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to transfer ownership', error: err.message });
  }
};
