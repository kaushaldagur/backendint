// Shared DB config consumed by both the app (via database.js) and the
// sequelize-cli (via .sequelizerc), so there is a single source of truth
// for connection settings across dev/test/production.
require('dotenv').config();

const sqlite = {
  dialect: 'sqlite',
  storage: process.env.SQLITE_STORAGE || './data/database.sqlite',
  logging: false,
};

const postgres = {
  dialect: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  logging: false,
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
};

const base = process.env.DB_DIALECT === 'postgres' ? postgres : sqlite;

module.exports = {
  development: base,
  test: { dialect: 'sqlite', storage: ':memory:', logging: false },
  production: base,
};
