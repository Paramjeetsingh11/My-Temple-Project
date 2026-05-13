const { verifyToken } = require('./roleMiddleware');

const authMiddleware = verifyToken;

module.exports = authMiddleware;

