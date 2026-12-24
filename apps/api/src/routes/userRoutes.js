
const express = require('express');

const {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  updateUserStatus
} = require('../controllers/userController');

const { protect } = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

// Every route requires authentication
router.use(protect);

// Owner and admin can create employees
router.post(
  '/',
  authorizeRoles('owner', 'admin'),
  createUser
);

// Owner and admin can view employee lists
router.get(
  '/',
  authorizeRoles('owner', 'admin'),
  getAllUsers
);

// Owner and admin can view employee details
router.get(
  '/:id',
  authorizeRoles('owner', 'admin'),
  getUserById
);

// Owner and admin can update employee details
router.put(
  '/:id',
  authorizeRoles('owner', 'admin'),
  updateUser
);

// Owner and admin can activate/deactivate employees
router.patch(
  '/:id/status',
  authorizeRoles('owner', 'admin'),
  updateUserStatus
);

module.exports = router;
