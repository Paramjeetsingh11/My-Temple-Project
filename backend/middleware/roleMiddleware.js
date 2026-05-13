const jwt = require('jsonwebtoken');

// Logger for RBAC (Only in development)
const logAccess = (req, role, granted) => {
  if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
    const status = granted ? '✅ GRANTED' : '❌ DENIED';
    console.log(`[RBAC] ${new Date().toISOString()} | Route: ${req.originalUrl} | Method: ${req.method} | User: ${req.user?.email || 'N/A'} | Role: ${role} | Access: ${status}`);
  }
};

// 1. Verify JWT Token
const verifyToken = (req, res, next) => {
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
    
    // Standardize user object
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role || 'user'
    };

    if (process.env.NODE_ENV === 'development') {
      console.log(`[AUTH] Verified: ${req.user.email} (${req.user.role}) for ${req.originalUrl}`);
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
    
    const hasRole = roles.includes(req.user.role);
    logAccess(req, req.user.role, hasRole);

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
const adminOnly = checkRole(['admin']);
const trusteeOnly = checkRole(['trustee', 'admin']);
const operatorOnly = checkRole(['operator', 'trustee', 'admin']);

module.exports = {
  verifyToken,
  checkRole,
  adminOnly,
  trusteeOnly,
  operatorOnly
};
