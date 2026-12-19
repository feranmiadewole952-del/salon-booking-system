
const { z } = require('zod');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Service,
  Availability,
  Booking
} = require('../models');

const createBookingSchema = z.object({
  serviceId: z.number().int().positive(),
  startAt: z.string().refine(value => !Number.isNaN(Date.parse(value)))
});

const idSchema = z.object({
  id: z.string().regex(/^\d+$/)
});

const getBookings = async (req, res, next) => {
  try {
    let where = {};

    if (req.user.role === 'customer') {
      where.customerId = req.user.id;
    } else if (req.user.role === 'provider') {
      where.providerId = req.user.id;
    }

    const bookings = await Booking.findAll({
      where,
      include: [
        { model: User, as: 'customer', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'provider', attributes: ['id', 'name'] },
        { model: Service, as: 'service' }
      ],
      order: [['startAt', 'ASC']]
    });

    res.status(200).json(bookings);
  } catch (error) {
    next(error);
  }
};

const getBooking = async (req, res, next) => {
  try {
    const validation = idSchema.safeParse(req.params);

    if (!validation.success) {
      return res.status(400).json({ message: 'Invalid booking ID' });
    }

    const booking = await Booking.findByPk(validation.data.id, {
      include: [
        { model: User, as: 'customer', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'provider', attributes: ['id', 'name' ] },
        { model: Service, as: 'service' }
      ]
    });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const allowed =
      req.user.role === 'admin' ||
      booking.customerId === req.user.id ||
      booking.providerId === req.user.id;

    if (!allowed) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.status(200).json(booking);
  } catch (error) {
    next(error);
  }
};

const createBooking = async (req, res, next) => {
  const validation = createBookingSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      message: 'Invalid booking details',
      errors: validation.error.issues
    });
  }

  const transaction = await sequelize.transaction();

  try {
    const { serviceId, startAt: startAtInput } = validation.data;
    const startAt = new Date(startAtInput);

    if (startAt <= new Date()) {
      await transaction.rollback();
      return res.status(400).json({ message: 'Booking cannot start in the past' });
    }

    const service = await Service.findByPk(serviceId, { transaction });

    if (!service) {
      await transaction.rollback();
      return res.status(404).json({ message: 'Service not found' });
    }

    const provider = await User.findByPk(service.providerId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!provider || provider.role !== 'provider') {
      await transaction.rollback();
      return res.status(404).json({ message: 'Service provider not found' });
    }

    const endAt = new Date(
      startAt.getTime() + service.durationMinutes * 60 * 1000
    );

    if (startAt.toISOString().slice(0, 10) !== endAt.toISOString().slice(0, 10)) {
      await transaction.rollback();
      return res.status(400).json({
        message: 'Booking must finish on the same day'
      });
    }

    const dayOfWeek = startAt.getUTCDay();
    const startTime = startAt.toISOString().slice(11, 19);
    const endTime = endAt.toISOString().slice(11, 19);

    const availability = await Availability.findOne({
      where: {
        providerId: provider.id,
        dayOfWeek
      },
      transaction
    });

    if (
      !availability ||
      startTime < availability.startTime ||
      endTime > availability.endTime
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: 'Booking is outside provider availability'
      });
    }

    const overlappingBooking = await Booking.findOne({
      where: {
        providerId: provider.id,
        status: { [Op.in]: ['pending', 'confirmed'] },
        startAt: { [Op.lt]: endAt },
        endAt: { [Op.gt]: startAt }
      },
      transaction
    });

    if (overlappingBooking) {
      await transaction.rollback();
      return res.status(409).json({
        message: 'This time slot is already booked'
      });
    }

    const booking = await Booking.create({
      customerId: req.user.id,
      providerId: provider.id,
      serviceId: service.id,
      startAt,
      endAt,
      status: 'pending'
    }, { transaction });

    await transaction.commit();

    res.status(201).json({
      message: 'Booking created successfully',
      booking
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    next(error);
  }
};

const updateBookingStatus = async (req, res, next) => {
  try {
    const idValidation = idSchema.safeParse(req.params);
    const bodyValidation = z.object({
      status: z.enum(['confirmed', 'cancelled', 'completed'])
    }).safeParse(req.body);

    if (!idValidation.success || !bodyValidation.success) {
      return res.status(400).json({ message: 'Invalid booking details' });
    }

    const booking = await Booking.findByPk(idValidation.data.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (
      req.user.role !== 'admin' &&
      booking.providerId !== req.user.id
    ) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const allowedTransitions = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['completed', 'cancelled'],
      cancelled: [],
      completed: []
    };

    const newStatus = bodyValidation.data.status;

    if (!allowedTransitions[booking.status].includes(newStatus)) {
      return res.status(400).json({
        message: 'Invalid booking status transition'
      });
    }

    booking.status = newStatus;
    await booking.save();

    res.status(200).json({
      message: 'Booking status updated',
      booking
    });
  } catch (error) {
    next(error);
  }
};

const cancelBooking = async (req, res, next) => {
  try {
    const validation = idSchema.safeParse(req.params);

    if (!validation.success) {
      return res.status(400).json({ message: 'Invalid booking ID' });
    }

    const booking = await Booking.findByPk(validation.data.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (
      req.user.role !== 'admin' &&
      booking.customerId !== req.user.id
    ) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (req.user.role !== 'admin') {
      const hoursUntilBooking =
        (new Date(booking.startAt) - new Date()) / (1000 * 60 * 60);

      if (hoursUntilBooking < 2) {
        return res.status(400).json({
          message: 'Bookings can only be cancelled at least 2 hours before the start time'
        });
      }
    }

    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({
        message: 'This booking cannot be cancelled'
      });
    }

    booking.status = 'cancelled';
    await booking.save();

    res.status(200).json({
      message: 'Booking cancelled successfully',
      booking
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBookings,
  getBooking,
  createBooking,
  updateBookingStatus,
  cancelBooking
};
