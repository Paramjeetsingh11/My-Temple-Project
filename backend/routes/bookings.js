const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const authMiddleware = require('../middleware/authMiddleware');

const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validateRequest');

router.get('/', authMiddleware, bookingController.getAllBookings);
router.post('/', 
  authMiddleware, 
  [
    body('temple_id').isInt().withMessage('Temple ID must be an integer'),
    body('date').isDate().withMessage('Valid date is required'),
    body('room_id').optional().isInt().withMessage('Room ID must be an integer')
  ],
  validateRequest,
  bookingController.createBooking
);

module.exports = router;
