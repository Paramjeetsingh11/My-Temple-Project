/**
 * Centralized Role-Based Access Control (RBAC) Middleware
 * Maps requested high-level roles to database role values.
 */

const ROLE_MAP = {
  'SUPER_ADMIN': 'admin',
  'TRUSTEE': 'trustee',
  'OPERATOR': 'operator',
  'USER': 'user'
};

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      console.error('[RBAC ERROR] No user found in request. Ensure verifyToken is called first.');
      return res.status(401).json({ 
        success: false, 
        message: "Unauthorized",
        error: "User context missing"
      });
    }

    const userRole = req.user.role; // Database role value (e.g., 'admin')
    
    // Convert allowed high-level roles to DB values
    const allowedDbRoles = allowedRoles.map(role => ROLE_MAP[role] || role);

    const hasAccess = allowedDbRoles.includes(userRole);

    if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
      const status = hasAccess ? '✅ GRANTED' : '❌ DENIED';
      console.log(`[RBAC] Route: ${req.originalUrl} | Method: ${req.method} | User: ${req.user.email} | Role: ${userRole} | Required: [${allowedRoles.join(', ')}] | Access: ${status}`);
    }

    if (!hasAccess) {
      return res.status(403).json({ 
        success: false, 
        message: "Access denied",
        error: `Requires one of these roles: ${allowedRoles.join(', ')}`
      });
    }

    next();
  };
};

module.exports = authorizeRoles;
