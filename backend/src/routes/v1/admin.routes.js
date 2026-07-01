const express = require('express');
const router = express.Router();

const adminController = require('../../controllers/adminController');
const authenticate = require('../../middleware/auth');
const authorize = require('../../middleware/authorize');

// Every route in this file is restricted to role === 'admin'.
router.use(authenticate);
router.use(authorize('admin'));

router.get('/users', adminController.listUsers);
router.get('/tasks', adminController.listAllTasks);

module.exports = router;
