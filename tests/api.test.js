
require('dotenv').config();

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = require('../app');
const {
  sequelize,
  User,
  Service,
  Availability,
  Booking
} = require('../models');

jest.setTimeout(30000);

describe('Salon Booking API - Complete Tests', () => {
  let admin;
  let provider;
  let anotherProvider;
  let customer;
  let anotherCustomer;

  let adminToken;
  let providerToken;
  let anotherProviderToken;
  let customerToken;
  let anotherCustomerToken;

  let service;
  let availability;

  const createdBookingIds = [];

  let futureDate;

  const makeToken = (user) =>
    jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

  const makeStartAt = (hour, minute = 0) => {
    const date = new Date(futureDate);
    date.setUTCHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  const createBookingDirectly = async (
    startAt,
    status = 'pending',
    customerId = customer.id
  ) => {
    const start = new Date(startAt);
    const end = new Date(start.getTime() + service.durationMinutes * 60000);

    const booking = await Booking.create({
      customerId,
      providerId: provider.id,
      serviceId: service.id,
      startAt: start,
      endAt: end,
      status
    });

    createdBookingIds.push(booking.id);
    return booking;
  };

  const bookThroughAPI = async (token, startAt, extra = {}) => {
    const response = await request(app)
      .post('/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId: service.id,
        startAt,
        ...extra
      });

    if (response.body.booking?.id) {
      createdBookingIds.push(response.body.booking.id);
    }

    return response;
  };

  beforeAll(async () => {
    await sequelize.authenticate();

    const passwordHash = await bcrypt.hash('TestPassword123', 10);
    const unique = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    admin = await User.create({
      name: 'Test Admin',
      email: `admin-${unique}@example.com`,
      passwordHash,
      role: 'admin'
    });

    provider = await User.create({
      name: 'Test Provider',
      email: `provider-${unique}@example.com`,
      passwordHash,
      role: 'provider'
    });

    anotherProvider = await User.create({
      name: 'Another Test Provider',
      email: `provider2-${unique}@example.com`,
      passwordHash,
      role: 'provider'
    });

    customer = await User.create({
      name: 'Test Customer',
      email: `customer-${unique}@example.com`,
      passwordHash,
      role: 'customer'
    });

    anotherCustomer = await User.create({
      name: 'Another Test Customer',
      email: `customer2-${unique}@example.com`,
      passwordHash,
      role: 'customer'
    });

    adminToken = makeToken(admin);
    providerToken = makeToken(provider);
    anotherProviderToken = makeToken(anotherProvider);
    customerToken = makeToken(customer);
    anotherCustomerToken = makeToken(anotherCustomer);

    service = await Service.create({
      name: 'Test Hair Service',
      durationMinutes: 60,
      price: 5000,
      providerId: provider.id
    });

    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 7);
    date.setUTCHours(0, 0, 0, 0);
    futureDate = date;

    availability = await Availability.create({
      providerId: provider.id,
      dayOfWeek: futureDate.getUTCDay(),
      startTime: '09:00:00',
      endTime: '17:00:00'
    });
  });

  afterAll(async () => {
    if (createdBookingIds.length) {
      await Booking.destroy({
        where: { id: createdBookingIds }
      });
    }

    if (availability) {
      await Availability.destroy({
        where: { id: availability.id }
      });
    }

    if (service) {
      await Service.destroy({
        where: { id: service.id }
      });
    }

    const userIds = [
      admin?.id,
      provider?.id,
      anotherProvider?.id,
      customer?.id,
      anotherCustomer?.id
    ].filter(Boolean);

    if (userIds.length) {
      await User.destroy({
        where: { id: userIds }
      });
    }

    await sequelize.close();
  });

  test('1. GET /health should return 200', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
  });

  test('2. Protected services endpoint should require authentication', async () => {
    const response = await request(app).get('/services');

    expect(response.status).toBe(401);
  });

  test('3. Unknown routes should return 404', async () => {
    const response = await request(app).get('/this-route-does-not-exist');

    expect(response.status).toBe(404);
  });

  test('4. Server should calculate booking endAt instead of accepting the supplied endAt', async () => {
    const startAt = makeStartAt(10);

    const response = await bookThroughAPI(customerToken, startAt, {
      endAt: '2030-01-01T00:00:00.000Z'
    });

    expect(response.status).toBe(201);

    const expectedEnd = new Date(
      new Date(startAt).getTime() + 60 * 60000
    ).toISOString();

    expect(new Date(response.body.booking.endAt).toISOString())
      .toBe(expectedEnd);
  });

  test('5. Booking in the past should be rejected', async () => {
    const past = new Date();
    past.setUTCDate(past.getUTCDate() - 1);
    past.setUTCHours(10, 0, 0, 0);

    const response = await bookThroughAPI(
      customerToken,
      past.toISOString()
    );

    expect(response.status).toBe(400);
  });

  test('6. Booking outside provider availability should be rejected', async () => {
    const response = await bookThroughAPI(
      customerToken,
      makeStartAt(8)
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/availability/i);
  });

  test('7. Two customers cannot book the same time simultaneously', async () => {
    const startAt = makeStartAt(12);

    const responses = await Promise.all([
      bookThroughAPI(customerToken, startAt),
      bookThroughAPI(anotherCustomerToken, startAt)
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort();

    expect(statuses).toEqual([201, 409]);
  });

  test('8. A customer cannot cancel another customer booking', async () => {
    const booking = await createBookingDirectly(makeStartAt(13));

    const response = await request(app)
      .delete(`/bookings/${booking.id}`)
      .set('Authorization', `Bearer ${anotherCustomerToken}`);

    expect(response.status).toBe(403);
  });

  test('9. A customer can cancel their own eligible booking', async () => {
    const booking = await createBookingDirectly(makeStartAt(14));

    const response = await request(app)
      .delete(`/bookings/${booking.id}`)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe('cancelled');
  });

  test('10. Only the assigned provider can update their booking', async () => {
    const booking = await createBookingDirectly(makeStartAt(15));

    const rejected = await request(app)
      .patch(`/bookings/${booking.id}/status`)
      .set('Authorization', `Bearer ${anotherProviderToken}`)
      .send({ status: 'confirmed' });

    expect(rejected.status).toBe(403);

    const accepted = await request(app)
      .patch(`/bookings/${booking.id}/status`)
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ status: 'confirmed' });

    expect(accepted.status).toBe(200);
    expect(accepted.body.booking.status).toBe('confirmed');
  });

  test('11. Invalid booking status transitions should be rejected', async () => {
    const booking = await createBookingDirectly(makeStartAt(16));

    const invalidFirstTransition = await request(app)
      .patch(`/bookings/${booking.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'completed' });

    expect(invalidFirstTransition.status).toBe(400);

    const confirmed = await request(app)
      .patch(`/bookings/${booking.id}/status`)
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ status: 'confirmed' });

    expect(confirmed.status).toBe(200);

    const completed = await request(app)
      .patch(`/bookings/${booking.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'completed' });

    expect(completed.status).toBe(200);
    expect(completed.body.booking.status).toBe('completed');

    const invalidFinalTransition = await request(app)
      .patch(`/bookings/${booking.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'cancelled' });

    expect(invalidFinalTransition.status).toBe(400);
  });

  test('12. Available slots should exclude already booked times', async () => {
    const startAt = makeStartAt(14);
    await createBookingDirectly(startAt);

    const dateString = futureDate.toISOString().slice(0, 10);

    const response = await request(app)
      .get(`/providers/${provider.id}/slots?date=${dateString}`);

    expect(response.status).toBe(200);

    const bookedSlotExists = response.body.slots.some(
      (slot) => new Date(slot.startAt).getTime() ===
        new Date(startAt).getTime()
    );

    expect(bookedSlotExists).toBe(false);
  });
});
