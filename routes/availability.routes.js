
const express = require('express');
const router = express.Router();

const availabilityController = require('../controllers/availability.controller');
const authenticate = require('../middleware/auth.middleware');
const authorize = require('../middleware/role.middleware');

router.put(
  '/:id/availability',
  authenticate,
  authorize('admin', 'provider'),
  availabilityController.setAvailability
);

module.exports = router;
