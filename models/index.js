
const sequelize = require('../config/db');
const { DataTypes } = require('sequelize');


const User = require('./User')(sequelize, DataTypes);
const Service = require('./Service')(sequelize, DataTypes);
const Availability = require('./Availability')(sequelize, DataTypes);
const Booking = require('./Booking')(sequelize, DataTypes);


User.hasMany(Service, {
  foreignKey: 'providerId',
  as: 'services'
});

Service.belongsTo(User, {
  foreignKey: 'providerId',
  as: 'provider'
});

User.hasMany(Availability, {
  foreignKey: 'providerId',
  as: 'availabilities'
});

Availability.belongsTo(User, {
  foreignKey: 'providerId',
  as: 'provider'
});


User.hasMany(Booking, {
  foreignKey: 'customerId',
  as: 'customerBookings'
});

User.hasMany(Booking, {
  foreignKey: 'providerId',
  as: 'providerBookings'
});

Booking.belongsTo(User, {
  foreignKey: 'customerId',
  as: 'customer'
});

Booking.belongsTo(User, {
  foreignKey: 'providerId',
  as: 'provider'
});

Service.hasMany(Booking, {
  foreignKey: 'serviceId',
  as: 'bookings'
});

Booking.belongsTo(Service, {
  foreignKey: 'serviceId',
  as: 'service'
});

// Export everything
module.exports = {
  sequelize,
  User,
  Service,
  Availability,
  Booking
};
