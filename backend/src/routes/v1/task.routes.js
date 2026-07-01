const express = require('express');
const router = express.Router();

const taskController = require('../../controllers/taskController');
const authenticate = require('../../middleware/auth');
const authorize = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const {
  createTaskRules,
  updateTaskRules,
  idParamRule,
  listQueryRules,
} = require('../../validators/taskValidators');

// All task routes require a valid JWT. Both 'user' and 'admin' can manage
// tasks; ownership scoping happens inside the controller. Uncomment the
// authorize('admin') line on any route below to make it admin-only.
router.use(authenticate);
router.use(authorize('user', 'admin'));

router.post('/', createTaskRules, validate, taskController.createTask);
router.get('/', listQueryRules, validate, taskController.listTasks);
router.get('/:id', idParamRule, validate, taskController.getTask);
router.patch('/:id', updateTaskRules, validate, taskController.updateTask);
router.delete('/:id', idParamRule, validate, taskController.deleteTask);

module.exports = router;
