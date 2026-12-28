
const express = require('express');

const {
  addComment,
  getComments
} = require('../controllers/commentController');

const { protect } = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

router.use(
  authorizeRoles('owner', 'admin', 'agent', 'requester')
);

router.post('/:ticketId', addComment);

router.get('/:ticketId', getComments);

module.exports = router;
