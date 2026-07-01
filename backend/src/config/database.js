const { Sequelize } = require('sequelize');
const path = require('path');
const fs = require('fs');
const config = require('./config');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

if (dbConfig.dialect === 'sqlite' && dbConfig.storage !== ':memory:') {
  const dir = path.dirname(dbConfig.storage);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const sequelize =
  dbConfig.dialect === 'postgres'
    ? new Sequelize(dbConfig.database, dbConfig.username, dbConfig.password, dbConfig)
    : new Sequelize(dbConfig);

module.exports = sequelize;
