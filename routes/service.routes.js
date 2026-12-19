
const express = require('express');
const router = express.Router();

const serviceController = require('../controllers/service.controller');
const authenticate = require('../middleware/auth.middleware');
const authorize = require('../middleware/role.middleware');

router.get('/', authenticate, serviceController.getServices);
router.post(
  '/',
  authenticate,
  authorize('admin', 'provider'),
  serviceController.createService
);

router.patch(
  '/:id',
  authenticate,
  authorize('admin', 'provider'),
  serviceController.updateService
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin', 'provider'),
  serviceController.deleteService
);

module.exports = router;
