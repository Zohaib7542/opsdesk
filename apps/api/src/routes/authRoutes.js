
const express = require('express');

const {
  login,
  refreshAccessToken,
  logout,
} = require('../controllers/authController');
const { protect } = require("../middleware/authMiddleware");
const {
  loginLimiter,
} = require("../middleware/rateLimitMiddleware");
const {
  loginValidation,
} = require("../validators/authValidators");

const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.post('/login', login);
router.post("/login", loginLimiter, login);
router.post("/refresh", refreshAccessToken);
router.post("/logout", protect, logout);
router.post(
  "/login",
  loginLimiter,
  loginValidation,
  validateRequest,
  login
);


module.exports = router;
