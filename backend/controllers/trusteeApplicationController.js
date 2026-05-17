const bcrypt = require('bcryptjs');
const { db } = require('../config/db');
const TrusteeApplicationModel = require('../models/trusteeApplicationModel');

const VALID_STATUSES = new Set(['pending', 'field_verification', 'approved', 'rejected']);

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const createTemporaryPassword = (applicationId) => {
  const year = new Date().getFullYear();
  return `Trustee@${year}${String(applicationId).padStart(4, '0')}`;
};

exports.createApplication = async (req, res) => {
  try {
    const payload = {
      ...req.body,
      email: normalizeEmail(req.body.email)
    };

    if (!payload.applicant_name || !payload.email || !payload.phone || !payload.temple_name || !payload.temple_location) {
      return res.status(400).json({
        success: false,
        message: 'Applicant name, email, phone, temple name and temple location are required'
      });
    }

    const existing = await TrusteeApplicationModel.findByEmail(payload.email);
    if (existing && ['pending', 'field_verification'].includes(existing.status)) {
      return res.status(409).json({
        success: false,
        message: 'A trustee verification request is already under review for this email'
      });
    }

    const id = await TrusteeApplicationModel.create(payload);

    res.status(201).json({
      success: true,
      message: 'Trustee verification request submitted successfully',
      data: { id, status: 'pending' }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to submit trustee application', error: error.message });
  }
};

exports.getApplications = async (req, res) => {
  try {
    const applications = await TrusteeApplicationModel.getAll();
    res.json({ success: true, data: applications });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch trustee applications', error: error.message });
  }
};

exports.reviewApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, review_notes } = req.body;
    const nextStatus = String(status || '').toLowerCase();

    if (!VALID_STATUSES.has(nextStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid trustee application status' });
    }

    const application = await TrusteeApplicationModel.getById(id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Trustee application not found' });
    }

    let activatedUserId = application.activated_user_id;
    let temporaryPassword = null;

    if (nextStatus === 'approved' && !activatedUserId) {
      const [existingUsers] = await db.query('SELECT id, role FROM users WHERE email = ?', [application.email]);

      if (existingUsers.length > 0) {
        activatedUserId = existingUsers[0].id;
        await db.query(
          'UPDATE users SET role = ?, is_verified = TRUE WHERE id = ?',
          ['trustee', activatedUserId]
        );
      } else {
        temporaryPassword = createTemporaryPassword(application.id);
        const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
        const [result] = await db.query(
          'INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, ?, TRUE)',
          [application.applicant_name, application.email, hashedPassword, 'trustee']
        );
        activatedUserId = result.insertId;
      }
    }

    await TrusteeApplicationModel.updateReview(id, {
      status: nextStatus,
      review_notes,
      reviewed_by: req.user.id,
      activated_user_id: activatedUserId
    });

    res.json({
      success: true,
      message: nextStatus === 'approved' ? 'Trustee approved and account activated' : 'Trustee application updated',
      data: {
        id: Number(id),
        status: nextStatus,
        activated_user_id: activatedUserId,
        temporary_password: temporaryPassword
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to review trustee application', error: error.message });
  }
};
