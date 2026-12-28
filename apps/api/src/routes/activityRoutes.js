
const express = require('express');

const {
  getTicketActivities
} = require('../controllers/activityController');

const { protect } = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

router.use(
  authorizeRoles('owner', 'admin', 'agent', 'requester')
);

router.get('/:ticketId', getTicketActivities);

module.exports = router;
