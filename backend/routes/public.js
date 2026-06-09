const express = require('express');
const router = express.Router();
const aartiController = require('../controllers/aartiController');
const eventController = require('../controllers/eventGovernanceController');
const templeController = require('../controllers/templeController');
const mediaController = require('../controllers/mediaGovernanceController');
const fieldVerificationController = require('../controllers/fieldVerificationController');

// Public access
router.get('/temples', templeController.getAllTemples);
router.get('/temples/:id', templeController.getTempleById);
router.get('/temples/:id/verification', fieldVerificationController.publicVerification);
router.get('/aarti', aartiController.getAllAartis);
router.get('/temples/:templeId/aarti', aartiController.getAartiByTemple);
router.get('/temples/:templeId/events', eventController.getEventsByTemple);
router.get('/temples/:templeId/gallery', mediaController.getPublicGallery);

module.exports = router;
