const { Task, User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Access rule used throughout this controller:
//   - 'user' role: can only read/update/delete tasks they own
//   - 'admin' role: can read/update/delete any task
const buildOwnershipFilter = (req) =>
  req.user.role === 'admin' ? {} : { ownerId: req.user.id };

// POST /api/v1/tasks
const createTask = asyncHandler(async (req, res) => {
  const { title, description, status } = req.body;
  const task = await Task.create({
    title,
    description,
    status,
    ownerId: req.user.id,
  });
  res.status(201).json({ success: true, message: 'Task created.', data: { task } });
});

// GET /api/v1/tasks?page=&limit=&status=
const listTasks = asyncHandler(async (req, res) => {
  const page = req.query.page || 1;
  const limit = req.query.limit || 10;
  const offset = (page - 1) * limit;

  const where = buildOwnershipFilter(req);
  if (req.query.status) where.status = req.query.status;

  const { rows, count } = await Task.findAndCountAll({
    where,
    limit,
    offset,
    order: [['createdAt', 'DESC']],
    include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }],
  });

  res.status(200).json({
    success: true,
    data: {
      tasks: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
      },
    },
  });
});

// GET /api/v1/tasks/:id
const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    where: { id: req.params.id, ...buildOwnershipFilter(req) },
    include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }],
  });
  if (!task) throw new ApiError(404, 'Task not found.');
  res.status(200).json({ success: true, data: { task } });
});

// PATCH /api/v1/tasks/:id
const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    where: { id: req.params.id, ...buildOwnershipFilter(req) },
  });
  if (!task) throw new ApiError(404, 'Task not found.');

  const { title, description, status } = req.body;
  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (status !== undefined) task.status = status;

  await task.save();
  res.status(200).json({ success: true, message: 'Task updated.', data: { task } });
});

// DELETE /api/v1/tasks/:id
const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    where: { id: req.params.id, ...buildOwnershipFilter(req) },
  });
  if (!task) throw new ApiError(404, 'Task not found.');

  await task.destroy();
  res.status(200).json({ success: true, message: 'Task deleted.' });
});

module.exports = { createTask, listTasks, getTask, updateTask, deleteTask };
