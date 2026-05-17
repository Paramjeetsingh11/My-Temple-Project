const express = require('express');
const router = express.Router();
const trusteeApplicationController = require('../controllers/trusteeApplicationController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.post('/', trusteeApplicationController.createApplication);
router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN'), trusteeApplicationController.getApplications);
router.put('/:id/review', verifyToken, authorizeRoles('SUPER_ADMIN'), trusteeApplicationController.reviewApplication);

module.exports = router;
