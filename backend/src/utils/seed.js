// Creates (or updates) a default admin account for local testing.
// Requires migrations to have already been run (`npm run migrate`).
// Run with: npm run seed
require('dotenv').config();
const { sequelize, User } = require('../models');

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'AdminPass123';

(async () => {
  try {
    await sequelize.authenticate();

    const [admin, created] = await User.findOrCreate({
      where: { email: ADMIN_EMAIL },
      defaults: {
        name: 'Default Admin',
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD, // hashed automatically by the beforeCreate hook
        role: 'admin',
      },
    });

    if (!created && admin.role !== 'admin') {
      admin.role = 'admin';
      await admin.save();
    }

    console.log(`✅ Admin ready: ${ADMIN_EMAIL} / ${created ? ADMIN_PASSWORD : '(existing password unchanged)'}`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  }
})();
