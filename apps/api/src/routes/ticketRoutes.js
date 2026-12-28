
const express = require('express');

const {
  createTicket,
  getAllTickets,
  getTicketById,
  assignTicket,
  updateTicketStatus,
  updateTicketPriority,
  getOverdueTickets
} = require('../controllers/ticketController');

const { protect } = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

// Authenticate every ticket request
router.use(protect);

// Refresh and verify current role from database
router.use(
  authorizeRoles('owner', 'admin', 'agent', 'requester')
);

// Create tickets
router.post('/', createTicket);

// List tickets
router.get('/', getAllTickets);

router.get(
  "/overdue",
  authorizeRoles("owner", "admin", "agent", "requester"),
  getOverdueTickets
);

// Get individual ticket
router.get('/:id', getTicketById);

// Assign ticket to agent
router.patch(
  '/:id/assign',
  authorizeRoles('owner', 'admin'),
  assignTicket
);

// Update ticket status
router.patch(
  '/:id/status',
  authorizeRoles('owner', 'admin', 'agent'),
  updateTicketStatus
);

router.patch(
  "/:id/priority",
  protect,
  authorizeRoles("owner", "admin"),
  updateTicketPriority
);

module.exports = router;
