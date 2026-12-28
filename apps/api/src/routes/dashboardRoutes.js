const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  getDashboardStats,
} = require("../controllers/dashboardController");

router.get(
  "/stats",
  protect,
  authorizeRoles("owner", "admin", "agent", "requester"),
  getDashboardStats
);

module.exports = router;