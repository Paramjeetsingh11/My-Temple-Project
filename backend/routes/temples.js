const express = require('express');
const router = express.Router();
const templeController = require('../controllers/templeController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const upload = require('../config/cloudinary');


const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validateRequest');

router.get('/', templeController.getAllTemples);
router.get('/:id', templeController.getTempleById);
router.get('/:id/rooms', templeController.getRoomsByTemple);

router.post('/', 
  authMiddleware, 
  roleMiddleware(['admin', 'trustee']), 
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('location').notEmpty().withMessage('Location is required')
  ],
  validateRequest,
  templeController.createTemple
);
router.put('/:id', authMiddleware, roleMiddleware(['admin', 'trustee']), templeController.updateTemple);
router.post('/:id/media', authMiddleware, upload.single('image'), templeController.uploadTempleMedia);

module.exports = router;
