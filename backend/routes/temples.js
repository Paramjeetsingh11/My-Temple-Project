const express = require('express');
const router = express.Router();
const templeController = require('../controllers/templeController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const upload = require('../config/cloudinary');
const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validateRequest');

// Public routes
router.get('/', templeController.getAllTemples);
router.get('/:id', templeController.getTempleById);
router.get('/:id/rooms', templeController.getRoomsByTemple);

// Protected routes
router.post('/', 
  verifyToken, 
  authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), 
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('location').notEmpty().withMessage('Location is required')
  ],
  validateRequest,
  templeController.createTemple
);

router.put('/:id', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE'), templeController.updateTemple);

// Media upload (OPERATOR + Above)
router.post('/:id/media', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR'), upload.single('image'), templeController.uploadTempleMedia);

module.exports = router;
