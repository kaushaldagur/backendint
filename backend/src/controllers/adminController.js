const { User, Task } = require('../models');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/v1/admin/users — admin-only, lists all users (no passwords)
const listUsers = asyncHandler(async (req, res) => {
  const users = await User.findAll({
    attributes: { exclude: ['password'] },
    order: [['createdAt', 'DESC']],
  });
  res.status(200).json({ success: true, data: { users } });
});

// GET /api/v1/admin/tasks — admin-only, lists every task in the system
const listAllTasks = asyncHandler(async (req, res) => {
  const tasks = await Task.findAll({
    include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }],
    order: [['createdAt', 'DESC']],
  });
  res.status(200).json({ success: true, data: { tasks } });
});

module.exports = { listUsers, listAllTasks };
