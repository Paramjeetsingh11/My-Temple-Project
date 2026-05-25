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
router.get('/my', verifyToken, authorizeRoles('TRUSTEE'), templeController.getMyTemples);
router.get('/:id', templeController.getTempleById);
router.get('/:id/rooms', templeController.getRoomsByTemple);

// Protected routes
router.post('/', 
  verifyToken, 
  authorizeRoles('TRUSTEE'), 
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('location').notEmpty().withMessage('Location is required')
  ],
  validateRequest,
  templeController.createTemple
);

router.put('/:id', verifyToken, authorizeRoles('TRUSTEE'), templeController.updateTemple);
router.patch('/:id/submit', verifyToken, authorizeRoles('TRUSTEE'), templeController.submitTemple);

router.patch('/:id/approve', verifyToken, authorizeRoles('SUPER_ADMIN'), templeController.approveTemple);
router.patch('/:id/suspend', verifyToken, authorizeRoles('SUPER_ADMIN'), templeController.suspendTemple);
router.patch('/:id/archive', verifyToken, authorizeRoles('SUPER_ADMIN'), templeController.archiveTemple);
router.patch('/:id/reactivate', verifyToken, authorizeRoles('SUPER_ADMIN'), templeController.reactivateTemple);
router.patch('/:id/transfer', verifyToken, authorizeRoles('SUPER_ADMIN'), templeController.transferTemple);

router.post('/:id/media', verifyToken, authorizeRoles('TRUSTEE'), upload.single('image'), templeController.uploadTempleMedia);

module.exports = router;
