const TenantAccessModel = require('../models/tenantAccessModel');
const { db } = require('../config/db');
const bcrypt = require('bcryptjs');
const AuditService = require('../services/auditService');

exports.getMyTemples = async (req, res) => {
  try {
    const temples = await TenantAccessModel.getTrusteeTemples(req.user.id);
    res.json({ success: true, data: temples });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getOperators = async (req, res) => {
  try {
    const operators = await TenantAccessModel.getOperatorsByTrustee(req.user.id);
    res.json({ success: true, data: operators });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAvailableOperators = async (req, res) => {
  try {
    const [operators] = await db.query(
      'SELECT id, name, email, role FROM users WHERE UPPER(role) = "OPERATOR" AND status = "ACTIVE" AND is_active = 1 ORDER BY name ASC'
    );
    res.json({ success: true, data: operators });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignOperator = async (req, res) => {
  try {
    const { temple_id, name, email, password } = req.body;
    let { operator_id } = req.body;

    if (!temple_id) {
      return res.status(400).json({ success: false, message: 'temple_id is required' });
    }

    let createdOperator = false;

    if (!operator_id) {
      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          message: 'operator_id or operator name, email and password are required'
        });
      }

      const [existingUsers] = await db.query('SELECT id, role FROM users WHERE email = ?', [email]);
      if (existingUsers.length > 0) {
        const existingRole = String(existingUsers[0].role || '').toUpperCase();
        if (existingRole !== 'OPERATOR') {
          return res.status(409).json({ success: false, message: 'Email already belongs to a non-operator account' });
        }
        operator_id = existingUsers[0].id;
      } else {
        const hashedPassword = await bcrypt.hash(password, 10);
        const [created] = await db.query(
          'INSERT INTO users (name, email, password, role, is_verified, status, is_active) VALUES (?, ?, ?, "OPERATOR", TRUE, "ACTIVE", TRUE)',
          [name, email, hashedPassword]
        );
        operator_id = created.insertId;
        createdOperator = true;

        await AuditService.logAction({
          actorId: req.user.id,
          actorRole: 'TRUSTEE',
          actionType: 'OPERATOR_CREATED',
          entityType: 'operator',
          entityId: operator_id,
          metadata: { email, templeId: Number(temple_id) }
        });
      }
    }

    const [operatorRows] = await db.query('SELECT id, role, status, is_active FROM users WHERE id = ?', [operator_id]);
    if (operatorRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Operator account not found' });
    }

    const operator = operatorRows[0];
    if (String(operator.role || '').toUpperCase() !== 'OPERATOR') {
      return res.status(400).json({ success: false, message: 'Selected account is not an operator' });
    }
    if (operator.status !== 'ACTIVE' || operator.is_active === 0 || operator.is_active === false) {
      return res.status(400).json({ success: false, message: 'Selected operator is not active' });
    }

    const id = await TenantAccessModel.assignOperator({
      trusteeId: req.user.id,
      operatorId: Number(operator_id),
      templeId: Number(temple_id)
    });

    await AuditService.logAction({
      actorId: req.user.id,
      actorRole: 'TRUSTEE',
      actionType: 'OPERATOR_ASSIGNED',
      entityType: 'operator_assignment',
      entityId: id || null,
      metadata: { operatorId: Number(operator_id), templeId: Number(temple_id), createdOperator }
    });

    res.status(201).json({
      success: true,
      message: createdOperator ? 'Operator created and assigned by trustee' : 'Operator assigned by trustee',
      data: { id, operatorId: Number(operator_id), createdOperator }
    });
  } catch (error) {
    res.status(403).json({ success: false, message: error.message });
  }
};

exports.removeOperator = async (req, res) => {
  try {
    const removed = await TenantAccessModel.removeOperatorAssignment(req.user.id, req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Operator assignment not found in your ecosystem' });
    }
    res.json({ success: true, message: 'Operator assignment removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const TrusteeApplicationService = require('../services/trusteeApplicationService');

exports.apply = async (req, res) => {
  try {
    const { fullName, email, phone, templeName, templeLocation } = req.body;
    if (!fullName || !email || !phone || !templeName || !templeLocation) {
      return res.status(400).json({
        success: false,
        message: 'Applicant name, email, phone, temple name and temple location are required'
      });
    }

    // Check if application with email already exists in pending
    const [existing] = await db.query('SELECT * FROM trustee_applications WHERE email = ? AND status IN ("pending", "field_verification")', [email]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A trustee verification request is already under review for this email'
      });
    }

    const id = await TrusteeApplicationService.createApplication(req.body);
    res.status(201).json({
      success: true,
      message: 'Trustee verification request submitted successfully',
      data: { id, status: 'pending' }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to submit trustee application', error: error.message });
  }
};

exports.suspendOperator = async (req, res) => {
  try {
    const operatorId = Number(req.params.id);
    const trusteeId = req.user.id;

    // Check if operator belongs to trustee's ecosystem
    const [profileRows] = await db.query(
      'SELECT * FROM operator_profiles WHERE user_id = ? AND trustee_id = ?',
      [operatorId, trusteeId]
    );
    if (profileRows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Operator is not in your ecosystem' });
    }

    // Update statuses
    await TenantAccessModel.updateOperatorProfileStatus(operatorId, 'inactive', new Date());
    await TenantAccessModel.updateUserStatus(operatorId, 'SUSPENDED', false);

    // Also update assignments to inactive to block workflow and direct access
    await db.query(
      'UPDATE operator_assignments SET status = "inactive" WHERE operator_id = ? AND trustee_id = ? AND status = "active"',
      [operatorId, trusteeId]
    );

    // Log audit action
    await AuditService.logAction({
      actorId: trusteeId,
      actorRole: 'TRUSTEE',
      actionType: 'OPERATOR_SUSPENDED',
      entityType: 'operator',
      entityId: operatorId,
      metadata: { operatorId }
    });

    res.json({ success: true, message: 'Operator suspended successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.reactivateOperator = async (req, res) => {
  try {
    const operatorId = Number(req.params.id);
    const trusteeId = req.user.id;

    // Check if operator belongs to trustee's ecosystem
    const [profileRows] = await db.query(
      'SELECT * FROM operator_profiles WHERE user_id = ? AND trustee_id = ?',
      [operatorId, trusteeId]
    );
    if (profileRows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Operator is not in your ecosystem' });
    }

    // Update statuses
    await TenantAccessModel.updateOperatorProfileStatus(operatorId, 'active', null);
    await TenantAccessModel.updateUserStatus(operatorId, 'ACTIVE', true);

    // Also reactivate assignments to active so they can access their assigned temples
    await db.query(
      'UPDATE operator_assignments SET status = "active" WHERE operator_id = ? AND trustee_id = ? AND status = "inactive"',
      [operatorId, trusteeId]
    );

    // Log audit action
    await AuditService.logAction({
      actorId: trusteeId,
      actorRole: 'TRUSTEE',
      actionType: 'OPERATOR_REACTIVATED',
      entityType: 'operator',
      entityId: operatorId,
      metadata: { operatorId }
    });

    res.json({ success: true, message: 'Operator reactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
