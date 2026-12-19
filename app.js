
require('dotenv').config();

const express = require('express');
const app = express();


const path = require('path');

app.use(express.json());
app.get('/', (req, res) => {
  res.status(200).json({
    message: 'Welcome to Salon Booking System API',
    status: 'running',
    endpoints: {
      health: '/health',
      services: '/services',
      login: '/auth/login',
      register: '/auth/register',
      bookings: '/bookings'
    }
  });
});
app.use('/auth', require('./routes/auth.routes'));
app.use('/services', require('./routes/service.routes'));
app.use('/providers', require('./routes/availability.routes'));
;
app.use('/bookings', require('./routes/booking.routes'));
app.use('/providers', require('./routes/slot.routes'));

app.get('/health', (req, res) => {
  res.status(200).json({
    message: 'Salon Booking API is running'
  });
});

app.get('/postman-collection', (req, res) => {
  res.download(
    path.join(__dirname, 'Salon_Booking_System.postman_collection.json')
  );
});

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({
    message: err.statusCode ? err.message : 'Internal server error'
  });
});

module.exports = app;
