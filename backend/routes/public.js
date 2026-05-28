const express = require('express');
const router = express.Router();
const aartiController = require('../controllers/aartiController');
const templeController = require('../controllers/templeController');

// Public access
router.get('/temples', templeController.getAllTemples);
router.get('/temples/:id', templeController.getTempleById);
router.get('/aarti', aartiController.getAllAartis);
router.get('/temples/:templeId/aarti', aartiController.getAartiByTemple);

module.exports = router;
