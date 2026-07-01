const sequelize = require('../config/database');
const User = require('./User');
const Task = require('./Task');

// Associations: a User has many Tasks; a Task belongs to a User (owner)
User.hasMany(Task, { foreignKey: 'ownerId', as: 'tasks', onDelete: 'CASCADE' });
Task.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

module.exports = { sequelize, User, Task };
