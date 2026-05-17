const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { verifyToken } = require('../middleware/roleMiddleware');
const authorizeRoles = require('../middleware/authorizeRoles');
const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validateRequest');

router.get('/', verifyToken, authorizeRoles('SUPER_ADMIN', 'TRUSTEE', 'OPERATOR', 'USER'), bookingController.getAllBookings);
router.post('/', 
  verifyToken, 
  [
    body('temple_id').isInt().withMessage('Temple ID must be an integer'),
    body('date').isDate().withMessage('Valid date is required'),
    body('room_id').optional().isInt().withMessage('Room ID must be an integer')
  ],
  validateRequest,
  bookingController.createBooking
);

module.exports = router;
