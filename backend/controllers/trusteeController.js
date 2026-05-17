const TenantAccessModel = require('../models/tenantAccessModel');
const { db } = require('../config/db');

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
      'SELECT id, name, email, role FROM users WHERE role = "operator" ORDER BY name ASC'
    );
    res.json({ success: true, data: operators });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignOperator = async (req, res) => {
  try {
    const { operator_id, temple_id } = req.body;
    if (!operator_id || !temple_id) {
      return res.status(400).json({ success: false, message: 'operator_id and temple_id are required' });
    }

    const id = await TenantAccessModel.assignOperator({
      trusteeId: req.user.id,
      operatorId: Number(operator_id),
      templeId: Number(temple_id)
    });

    res.status(201).json({ success: true, message: 'Operator assigned by trustee', data: { id } });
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
