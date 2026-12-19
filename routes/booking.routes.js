const express = require('express');
const router = express.Router();

const authenticate = require('../middleware/auth.middleware');
const authorize = require('../middleware/role.middleware');
const bookingController = require('../controllers/booking.controller');

router.use(authenticate);

router.get('/', bookingController.getBookings);
router.post('/', authorize('customer'), bookingController.createBooking);
router.get('/:id', bookingController.getBooking);
router.patch('/:id/status', authorize('admin', 'provider'), bookingController.updateBookingStatus);
router.delete('/:id', authorize('admin', 'customer'), bookingController.cancelBooking);

module.exports = router;