# Salon Booking System API

A REST API built with Node.js and Express for managing salon services, provider availability and customer appointments.

## Project Overview

This project allows customers to book salon appointments, providers to manage their availability and bookings, and administrators to manage the system.

## Technologies Used

- Node.js
- Express.js
- PostgreSQL
- Sequelize ORM
- JSON Web Token (JWT)
- Zod
- Jest
- Supertest

## Booking Business Rules Implemented

The system enforces the following booking rules:

1. **No Double Booking:** A provider cannot have overlapping bookings.
2. **Provider Availability:** Bookings must fall within the provider's available working hours.
3. **No Past Bookings:** Customers cannot book appointments in the past.
4. **Automatic End Time:** The server calculates the booking end time using the service duration. Customers cannot set it themselves.
5. **Cancellation Policy:** Customers can only cancel their own bookings at least two hours before the appointment.
6. **Provider Authorization:** Providers can only confirm or decline bookings assigned to them.
7. **Booking Status Transitions:** Only valid status changes are allowed. Invalid transitions are rejected.
8. **Available Time Slots:** The slots endpoint returns available times and excludes already-booked periods.

**Concurrency Control:** Booking creation uses a database transaction and provider row locking to prevent two customers from successfully booking the same time simultaneously.

## Live Deployment

https://salon-booking-system-rg30.onrender.com

## GitHub Repository

https://github.com/feranmiadewole952-del/salon-booking-system

## Features

- User registration and login
- Admin, provider and customer roles
- Authentication and role-based authorization
- Salon service management
- Provider availability management
- Appointment booking
- Booking cancellation
- Booking status updates
- Available appointment slots
- Double-booking prevention
- Input validation
- Error handling

## API Endpoints

Authentication

- POST /auth/register
- POST /auth/login

Services

- GET /services
- POST /services
- PATCH /services/:id
- DELETE /services/:id

Provider Availability

- PUT /providers/:id/availability
- GET /providers/:id/slots

Bookings

- POST /bookings
- GET /bookings
- GET /bookings/:id
- PATCH /bookings/:id/status
- DELETE /bookings/:id

Protected endpoints require authentication and the appropriate user role.

## Installation and Setup

Clone the repository:

    git clone https://github.com/feranmiadewole952-del/salon-booking-system.git

Enter the project folder:

    cd salon-booking-system

Install dependencies:

    npm install

Create a .env file using the variables provided in .env.example.

Run database migrations:

    npx sequelize-cli db:migrate

Start the development server:

    npm run dev

## Environment Variables

The application uses environment variables for database configuration, server settings and JWT authentication.

See .env.example for the required variable names.

Do not upload your actual .env file or secret credentials to GitHub.

## Testing

Run the automated test suite:

    npm test

Current test coverage includes:

- Health endpoint response
- Services endpoint response
- Unknown route handling
- Simultaneous booking attempts to prevent double booking

Test result: 4 tests passed.

## Booking Timezone

Booking timestamps are stored and processed in UTC.

Nigeria operates on West Africa Time (WAT), which is UTC+1.

## Postman Collection

The Postman collection is included in the project repository:

Salon_Booking_System.postman_collection.json

Import the collection into Postman to test the API.

## Deployment

The API is deployed using Render.

Live URL:

https://salon-booking-system-rg30.onrender.com

## Author

Developed as a backend development cohort project.