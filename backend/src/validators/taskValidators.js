const { body, param, query } = require('express-validator');

const createTaskRules = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required.')
    .isLength({ max: 150 }).withMessage('Title must be at most 150 characters.'),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('status')
    .optional()
    .isIn(['pending', 'in_progress', 'completed'])
    .withMessage('Status must be pending, in_progress, or completed.'),
];

const updateTaskRules = [
  param('id').isUUID().withMessage('Invalid task id.'),
  body('title').optional().trim().isLength({ min: 1, max: 150 }),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('status')
    .optional()
    .isIn(['pending', 'in_progress', 'completed'])
    .withMessage('Status must be pending, in_progress, or completed.'),
];

const idParamRule = [param('id').isUUID().withMessage('Invalid task id.')];

const listQueryRules = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('status').optional().isIn(['pending', 'in_progress', 'completed']),
];

module.exports = { createTaskRules, updateTaskRules, idParamRule, listQueryRules };
