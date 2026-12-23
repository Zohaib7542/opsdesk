
const express = require('express');

const {
  registerOrganization
} = require('../controllers/organizationController');

const router = express.Router();

router.post('/register', registerOrganization);

module.exports = router;
