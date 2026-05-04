const express = require('express');
const router = express.Router();
const donationController = require('../controllers/donationController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware, donationController.getAllDonations);
router.post('/create-order', authMiddleware, donationController.createOrder);
router.post('/', authMiddleware, donationController.createDonation);

module.exports = router;
