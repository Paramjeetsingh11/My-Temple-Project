const express = require('express');
const router = express.Router();
const donationController = require('../controllers/donationController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');

router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR', 'USER'), donationController.getAllDonations);
router.post('/create-order', verifyToken, donationController.createOrder);
router.post('/', verifyToken, donationController.createDonation);

module.exports = router;
