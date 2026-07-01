const express = require('express');
const router = express.Router();

const authController = require('../../controllers/authController');
const authenticate = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const {
  registerRules,
  loginRules,
  refreshRules,
} = require('../../validators/authValidators');

router.post('/register', registerRules, validate, authController.register);
router.post('/login', loginRules, validate, authController.login);
router.post('/refresh', refreshRules, validate, authController.refresh);
router.get('/me', authenticate, authController.me);

module.exports = router;
