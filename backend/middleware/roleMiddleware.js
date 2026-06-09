const jwt = require('jsonwebtoken');

const normalizeDbRole = (role) => {
  switch (String(role || '').toUpperCase()) {
    case 'SUPER_ADMIN':
    case 'ADMIN':
      return 'SUPER_ADMIN';
    case 'DEVOTEE':
    case 'USER':
      return 'DEVOTEE';
    case 'TRUSTEE':
      return 'TRUSTEE';
    case 'OPERATOR':
      return 'OPERATOR';
    case 'FIELD_VERIFICATION_OFFICER':
    case 'VERIFICATION_OFFICER':
      return 'FIELD_VERIFICATION_OFFICER';
    default:
      return 'DEVOTEE';
  }
};

// Logger for RBAC (Only in development)
const logAccess = (req, role, granted) => {
  if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
    const status = granted ? '✅ GRANTED' : '❌ DENIED';
    console.log(`[RBAC] ${new Date().toISOString()} | Route: ${req.originalUrl} | Method: ${req.method} | User: ${req.user?.email || 'N/A'} | Role: ${role} | Access: ${status}`);
  }
};

// 1. Verify JWT Token
const verifyToken = async (req, res, next) => {
  const authHeader = req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.replace('Bearer ', '') : authHeader;
  
  if (!token) {
    if (process.env.NODE_ENV === 'development') {
      console.warn(`[AUTH] Missing token for route: ${req.originalUrl}`);
    }
    return res.status(401).json({ 
      success: false, 
      message: "Unauthorized",
      error: "No token provided"
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_jwt_key_123');
    
    // Database lookup enforces active status and authoritative role in real time.
    const { db } = require('../config/db');
    const [userRows] = await db.query('SELECT id, email, role, status, is_active FROM users WHERE id = ?', [decoded.id]);
    
    if (userRows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: "Unauthorized",
        error: "User not found"
      });
    }

    const dbUser = userRows[0];
    if (dbUser.status === 'SUSPENDED' || dbUser.is_active === 0 || dbUser.is_active === false) {
      return res.status(403).json({ 
        success: false, 
        message: "Access denied",
        error: "Account suspended"
      });
    }

    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: normalizeDbRole(dbUser.role)
    };

    if (process.env.NODE_ENV === 'development') {
      console.log(`[AUTH] Verified: ${req.user.email} (${req.user.role}) for ${req.originalUrl}`);
    }

    if (req.user.role === 'OPERATOR') {
      db.query('UPDATE operator_profiles SET last_active = NOW() WHERE user_id = ?', [req.user.id])
        .catch(err => console.error('[LAST_ACTIVE ERROR]', err.message));
    }

    next();
  } catch (err) {
    console.error(`[AUTH ERROR] Token verification failed: ${err.message}`);
    return res.status(401).json({ 
      success: false, 
      message: "Unauthorized",
      error: "Invalid or expired token"
    });
  }
};

// 2. Reusable Role Checker (Legacy support, prefer authorizeRoles)
const checkRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      logAccess(req, 'N/A', false);
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    
    const allowedRoles = roles.map(normalizeDbRole);
    const userRole = normalizeDbRole(req.user.role);
    const hasRole = allowedRoles.includes(userRole);
    logAccess(req, userRole, hasRole);

    if (!hasRole) {
      return res.status(403).json({ 
        success: false, 
        message: "Access denied",
        error: `Required roles: ${roles.join(', ')}`
      });
    }
    
    next();
  };
};

// 3. Role-specific shortcuts
const adminOnly = checkRole(['SUPER_ADMIN']);
const trusteeOnly = checkRole(['TRUSTEE', 'SUPER_ADMIN']);
const operatorOnly = checkRole(['OPERATOR', 'TRUSTEE', 'SUPER_ADMIN']);

// 4. Multi-Tenant Trustee Ownership Check
const requireTrusteeOwnership = async (req, res, next) => {
  try {
    if (req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'admin') {
      return next();
    }

    if (req.user?.role !== 'TRUSTEE' && req.user?.role !== 'trustee') {
      return res.status(403).json({ success: false, message: 'Must be a trustee to perform this action' });
    }

    const templeId = req.params.id || req.params.templeId || req.body.temple_id || req.query.temple_id;
    if (!templeId) {
      return next();
    }

    const TenantAccessModel = require('../models/tenantAccessModel');
    const ownsTemple = await TenantAccessModel.isTrusteeTempleOwner(req.user.id, Number(templeId));
    if (!ownsTemple) {
      return res.status(403).json({ success: false, message: 'Unauthorized: temple is outside your trustee ecosystem' });
    }

    next();
  } catch (err) {
    res.status(500).json({ success: false, message: 'Ownership check failed', error: err.message });
  }
};

// 5. Multi-Tenant Operator Scope Check
const requireOperatorTempleAccess = async (req, res, next) => {
  try {
    if (req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'admin') {
      return next();
    }

    if (req.user?.role === 'TRUSTEE' || req.user?.role === 'trustee') {
      return requireTrusteeOwnership(req, res, next);
    }

    if (req.user?.role !== 'OPERATOR' && req.user?.role !== 'operator') {
      return res.status(403).json({ success: false, message: 'Must be an operator or higher to perform this action' });
    }

    const templeId = req.params.id || req.params.templeId || req.body.temple_id || req.query.temple_id;
    if (!templeId) {
      return next();
    }

    const TenantAccessModel = require('../models/tenantAccessModel');
    const isAssigned = await TenantAccessModel.isOperatorAssigned(req.user.id, Number(templeId));
    if (!isAssigned) {
      return res.status(403).json({ success: false, message: 'Unauthorized: temple is outside your assigned scope' });
    }

    next();
  } catch (err) {
    res.status(500).json({ success: false, message: 'Operator access check failed', error: err.message });
  }
};

module.exports = {
  verifyToken,
  checkRole,
  requireRole: checkRole, // Alias
  requireTrusteeOwnership,
  requireOperatorTempleAccess,
  adminOnly,
  trusteeOnly,
  operatorOnly
};
