const bcrypt = require('bcryptjs');
const { db } = require('../config/db');
const TrusteeApplicationModel = require('../models/trusteeApplicationModel');
const NotificationService = require('../services/notificationService');

const VALID_STATUSES = new Set(['pending', 'field_verification', 'approved', 'rejected']);

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const createTemporaryPassword = (applicationId) => {
  if (process.env.NODE_ENV !== 'production') {
    return 'Temp@123';
  }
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
    await NotificationService.notifySuperAdmins({
      title: 'Trustee Application Submitted',
      message: `${payload.applicant_name} submitted a trustee application for ${payload.temple_name}. Verification required.`,
      notificationType: 'TRUSTEE_APPLICATION_SUBMITTED',
      relatedEntityType: 'TRUSTEE_APPLICATION',
      relatedEntityId: id,
      actorRole: 'SYSTEM'
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));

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
      const isDev = process.env.NODE_ENV !== 'production';

      if (existingUsers.length > 0) {
        activatedUserId = existingUsers[0].id;
        // In development mode, reset password to Temp@123 for deterministic onboarding/testing
        if (isDev) {
          const tempPassword = 'Temp@123';
          const hashedPassword = await bcrypt.hash(tempPassword, 10);
          await db.query(
            'UPDATE users SET role = ?, is_verified = TRUE, password = ? WHERE id = ?',
            ['TRUSTEE', hashedPassword, activatedUserId]
          );
          console.log("\n[NEW TRUSTEE ACCOUNT]");
          console.log("Email:", application.email);
          console.log("Password:", tempPassword, "\n");
        } else {
          await db.query(
            'UPDATE users SET role = ?, is_verified = TRUE WHERE id = ?',
            ['TRUSTEE', activatedUserId]
          );
        }
      } else {
        temporaryPassword = createTemporaryPassword(application.id);
        const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
        const [result] = await db.query(
          'INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, ?, TRUE)',
          [application.applicant_name, application.email, hashedPassword, 'TRUSTEE']
        );
        activatedUserId = result.insertId;
        
        if (isDev) {
          console.log("\n[NEW TRUSTEE ACCOUNT]");
          console.log("Email:", application.email);
          console.log("Password:", temporaryPassword, "\n");
        }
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
