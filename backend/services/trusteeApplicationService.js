const { db } = require('../config/db');
const bcrypt = require('bcryptjs');
const NotificationService = require('./notificationService');

class TrusteeApplicationService {
  // Map DB row to API response
  static toDTO(row) {
    if (!row) return null;
    return {
      id: row.id,
      fullName: row.fullName || row.applicant_name || "",
      email: row.email || "",
      phone: row.phone || "",
      templeName: row.templeName || row.temple_name || "",
      templeLocation: row.templeLocation || row.temple_location || "",
      trustName: row.trustName || row.trust_name || "",
      governmentId: row.governmentId || row.government_id || "",
      description: row.description || row.message || "",
      status: String(row.status || '').toUpperCase(),
      rejectionReason: row.review_notes || "",
      submittedAt: row.created_at,
      reviewedAt: row.reviewed_at,
      reviewedBy: row.reviewed_by
    };
  }

  // Handle POST /api/trustee/apply
  static async createApplication(payload) {
    const {
      fullName,
      email,
      phone,
      templeName,
      templeLocation,
      trustName,
      governmentId,
      description
    } = payload;

    const [result] = await db.query(
      `INSERT INTO trustee_applications 
      (applicant_name, email, phone, temple_name, temple_location, trust_name, government_id, message, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [fullName, email, phone, templeName, templeLocation, trustName, governmentId, description]
    );

    await NotificationService.notifySuperAdmins({
      title: 'Trustee Application Submitted',
      message: `${fullName} submitted a trustee application for ${templeName}. Verification required.`,
      notificationType: 'TRUSTEE_APPLICATION_SUBMITTED',
      relatedEntityType: 'TRUSTEE_APPLICATION',
      relatedEntityId: result.insertId,
      actorRole: 'SYSTEM'
    }).catch((error) => console.error('[NOTIFICATION ERROR]', error.message));

    return result.insertId;
  }

  // Handle GET /api/super-admin/trustee-applications
  static async getAllApplications() {
    const [rows] = await db.query('SELECT * FROM trustee_applications ORDER BY created_at DESC');
    return rows.map(this.toDTO);
  }

  static async getApplicationById(id) {
    const [rows] = await db.query('SELECT * FROM trustee_applications WHERE id = ?', [id]);
    return rows.length ? rows[0] : null;
  }

  static async updateApplicationStatus(id, status, reviewNotes = null, reviewedBy = null, activatedUserId = null) {
    const params = [status.toLowerCase()];
    let sql = 'UPDATE trustee_applications SET status = ?';
    
    if (reviewNotes !== null) {
      sql += ', review_notes = ?';
      params.push(reviewNotes);
    }
    
    if (reviewedBy !== null) {
      sql += ', reviewed_by = ?, reviewed_at = NOW()';
      params.push(reviewedBy);
    }

    if (activatedUserId !== null) {
      sql += ', activated_user_id = ?';
      params.push(activatedUserId);
    }

    sql += ' WHERE id = ?';
    params.push(id);

    await db.query(sql, params);
  }

  // The actual approval workflow
  static async approveTrustee(id, reviewedBy) {
    const app = await this.getApplicationById(id);
    if (!app) throw new Error('Application not found');
    if (app.status === 'approved') throw new Error('Already approved');

    // Generate random temp password or use deterministic one in development
    const isDev = process.env.NODE_ENV !== 'production';
    const tempPassword = isDev ? 'Temp@123' : Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    // Create user if they don't exist by email, or update them to trustee
    let userId;
    const [existing] = await db.query('SELECT * FROM users WHERE email = ?', [app.email]);
    if (existing.length > 0) {
      userId = existing[0].id;
      // In development mode, update the password to Temp@123 so they can log in immediately and deterministically
      if (isDev) {
        await db.query(
          'UPDATE users SET role = "TRUSTEE", status = "ACTIVE", is_active = TRUE, password = ? WHERE id = ?',
          [hashedPassword, userId]
        );
      } else {
        await db.query('UPDATE users SET role = "TRUSTEE", status = "ACTIVE", is_active = TRUE WHERE id = ?', [userId]);
      }
    } else {
      const [res] = await db.query(
        'INSERT INTO users (name, email, role, status, is_active, password, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [app.applicant_name, app.email, 'TRUSTEE', 'ACTIVE', true, hashedPassword, true]
      );
      userId = res.insertId;
    }

    // Insert/Update trustee profile matching Phase 6A table requirements
    await db.query(
      `INSERT INTO trustee_profiles (user_id, application_id, verification_status, status, verified_at, verified_by, organization_name, contact_phone)
       VALUES (?, ?, 'verified', 'verified', NOW(), ?, ?, ?)
       ON DUPLICATE KEY UPDATE verification_status = 'verified', status = 'verified', verified_at = NOW(), verified_by = ?, organization_name = VALUES(organization_name), contact_phone = VALUES(contact_phone)`,
      [userId, id, reviewedBy, app.trust_name || app.organization_name || '', app.phone || '', reviewedBy]
    );

    // Print generated password clearly to terminal in development mode only
    if (isDev) {
      console.log("\n[NEW TRUSTEE ACCOUNT]");
      console.log("Email:", app.email);
      console.log("Password:", tempPassword, "\n");
    }

    // Update application
    await this.updateApplicationStatus(id, 'approved', null, reviewedBy, userId);

    // Write audit log
    const AuditService = require('./auditService');
    await AuditService.logAction({
      actorId: reviewedBy,
      actorRole: 'SUPER_ADMIN',
      actionType: 'TRUSTEE_APPROVED',
      entityType: 'trustee',
      entityId: userId,
      metadata: { applicationId: id, email: app.email }
    });

    return { userId, tempPassword };
  }

  static async rejectTrustee(id, reason, reviewedBy) {
    const app = await this.getApplicationById(id);
    if (!app) throw new Error('Application not found');
    await this.updateApplicationStatus(id, 'rejected', reason, reviewedBy);

    const AuditService = require('./auditService');
    await AuditService.logAction({
      actorId: reviewedBy,
      actorRole: 'SUPER_ADMIN',
      actionType: 'TRUSTEE_REJECTED',
      entityType: 'trustee',
      entityId: id,
      metadata: { reason }
    });
  }

  static async suspendTrustee(id, reviewedBy) {
    const app = await this.getApplicationById(id);
    if (!app) throw new Error('Application not found');
    // Only suspending approved trustees as per instructions
    if (app.status !== 'approved') throw new Error('Can only suspend approved applications');
    
    // Suspend user
    if (app.activated_user_id) {
      await db.query('UPDATE users SET status = "SUSPENDED", is_active = FALSE WHERE id = ?', [app.activated_user_id]);
      await db.query('UPDATE trustee_profiles SET status = "suspended", suspended_at = NOW() WHERE user_id = ?', [app.activated_user_id]);
    }

    await this.updateApplicationStatus(id, 'suspended', 'Suspended by Super Admin', reviewedBy);

    const AuditService = require('./auditService');
    await AuditService.logAction({
      actorId: reviewedBy,
      actorRole: 'SUPER_ADMIN',
      actionType: 'TRUSTEE_SUSPENDED',
      entityType: 'trustee',
      entityId: app.activated_user_id,
      metadata: { applicationId: id }
    });
  }

  static async reactivateTrustee(id, reviewedBy) {
    const app = await this.getApplicationById(id);
    if (!app) throw new Error('Application not found');
    if (app.status !== 'suspended') throw new Error('Application is not suspended');
    
    if (app.activated_user_id) {
      await db.query('UPDATE users SET status = "ACTIVE", is_active = TRUE WHERE id = ?', [app.activated_user_id]);
      await db.query('UPDATE trustee_profiles SET status = "verified", suspended_at = NULL WHERE user_id = ?', [app.activated_user_id]);
    }
    
    await this.updateApplicationStatus(id, 'approved', 'Reactivated by Super Admin', reviewedBy);

    const AuditService = require('./auditService');
    await AuditService.logAction({
      actorId: reviewedBy,
      actorRole: 'SUPER_ADMIN',
      actionType: 'TRUSTEE_REACTIVATED',
      entityType: 'trustee',
      entityId: app.activated_user_id,
      metadata: { applicationId: id }
    });
  }
}

module.exports = TrusteeApplicationService;
