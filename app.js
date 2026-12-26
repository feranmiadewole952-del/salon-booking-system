const cors = require('cors');
require('dotenv').config();

const express = require('express');
const app = express();


const path = require('path');

app.use(express.json());
app.use(cors());

app.get('/', async (req, res) => {
  try {
    await require('./config/db').authenticate();

    res.status(200).json({
      success: true,
      message: 'Salon Booking System API is running successfully!',
      status: 'Operational',
      database: 'Connected',
      version: '1.0.0'
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'API is running, but database connection failed.',
      status: 'Degraded'
    });
  }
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
