const express = require('express');
const router = express.Router();
const controller = require('../controllers/publishedContentController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/', verifyToken, authorizeRoles('TRUSTEE', 'SUPER_ADMIN'), controller.getPublishedContent);

module.exports = router;
