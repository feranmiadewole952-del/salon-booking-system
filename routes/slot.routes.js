
const express = require('express');
const router = express.Router();

const slotController = require('../controllers/slot.controller');

router.get('/:id/slots', slotController.getSlots);

module.exports = router;
