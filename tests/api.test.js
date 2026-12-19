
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
});
