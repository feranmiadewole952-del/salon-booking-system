
require('dotenv').config();

const bcrypt = require('bcryptjs');

const accounts = [
  {
    name: 'Kemi Oladipo',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    role: 'admin'
  },
  {
    name: 'Amaka Eze',
    email: process.env.PROVIDER_ONE_EMAIL,
    password: process.env.PROVIDER_ONE_PASSWORD,
    role: 'provider'
  },
  {
    name: 'Yetunde Bakare',
    email: process.env.PROVIDER_TWO_EMAIL,
    password: process.env.PROVIDER_TWO_PASSWORD,
    role: 'provider'
  },
  {
    name: 'Zainab Musa',
    email: process.env.PROVIDER_THREE_EMAIL,
    password: process.env.PROVIDER_THREE_PASSWORD,
    role: 'provider'
  }
];

module.exports = {
  async up(queryInterface, Sequelize) {
    for (const account of accounts) {
      if (!account.email || !account.password) {
        throw new Error('Account details are missing from .env');
      }
    }

    const users = [];

    for (const account of accounts) {
      const existing = await queryInterface.rawSelect(
        'Users',
        {
          where: { email: account.email }
        },
        ['id']
      );

      if (!existing) {
        users.push({
          name: account.name,
          email: account.email,
          passwordHash: await bcrypt.hash(account.password, 10),
          role: account.role,
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
    }

    if (users.length > 0) {
      await queryInterface.bulkInsert('Users', users);
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('Users', {
      email: {
        [Sequelize.Op.in]: accounts.map(account => account.email)
      }
    });
  }
};
