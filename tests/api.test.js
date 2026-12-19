
const request = require('supertest');
const app = require('../app');

describe('Salon Booking API', () => {
  test('GET /health should return 200', async () => {
    const response = await request(app).get('/health');

    expect(response.statusCode).toBe(200);
    expect(response.body.message).toBe('Salon Booking API is running');
  });

  test('GET /services should return a list of services', async () => {
    const response = await request(app).get('/services');

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body.services)).toBe(true);
  });

  test('Unknown routes should return 404', async () => {
    const response = await request(app).get('/unknown-route');

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe('Route not found');
  });

  test('Two customers cannot book the same time simultaneously', async () => {
    const amaraLogin = await request(app)
      .post('/auth/login')
      .send({
        email: 'amara.okafor@example.com',
        password: 'AmaraSalon123'
      });

    const toluLogin = await request(app)
      .post('/auth/login')
      .send({
        email: 'tolu.adeyemi@example.com',
        password: 'ToluSalon123'
      });

    expect(amaraLogin.statusCode).toBe(200);
    expect(toluLogin.statusCode).toBe(200);

    const bookingDetails = {
      serviceId: 1,
      startAt: '2026-12-29T09:00:00.000Z'
    };

    const [amaraBooking, toluBooking] = await Promise.all([
      request(app)
        .post('/bookings')
        .set('Authorization', `Bearer ${amaraLogin.body.token}`)
        .send(bookingDetails),

      request(app)
        .post('/bookings')
        .set('Authorization', `Bearer ${toluLogin.body.token}`)
        .send(bookingDetails)
    ]);

    const statuses = [
      amaraBooking.statusCode,
      toluBooking.statusCode
    ].sort();

    expect(statuses).toEqual([201, 409]);

const successfulBooking =
  amaraBooking.statusCode === 201
    ? amaraBooking.body.booking
    : toluBooking.body.booking;

if (successfulBooking) {
  const { Booking, sequelize } = require('../models');

  await Booking.destroy({
    where: { id: successfulBooking.id }
  });
}
  });
});
afterAll(async () => {
  const { sequelize } = require('../models');
  await sequelize.close();
});