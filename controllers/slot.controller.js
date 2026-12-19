
const { z } = require('zod');
const { Op } = require('sequelize');
const { User, Service, Availability, Booking } = require('../models');

const getSlots = async (req, res, next) => {
  try {
    const params = z.object({
      id: z.string().regex(/^[1-9]\d*$/)
    }).safeParse(req.params);

    const query = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    }).safeParse(req.query);

    if (!params.success || !query.success) {
      return res.status(400).json({
        message: 'A valid provider ID and date are required'
      });
    }

    const { id } = params.data;
    const { date } = query.data;

    const dateStart = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(dateStart.getTime()) ||
      dateStart.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    const provider = await User.findOne({
      where: { id, role: 'provider' }
    });

    if (!provider) {
      return res.status(404).json({ message: 'Provider not found' });
    }

    const dayOfWeek = dateStart.getUTCDay();

    const availability = await Availability.findOne({
      where: { providerId: id, dayOfWeek }
    });

    if (!availability) {
      return res.status(200).json({
        date,
        slots: []
      });
    }

    const services = await Service.findAll({
      where: { providerId: id }
    });

    const dateEnd = new Date(dateStart.getTime() + 86400000);

    const bookings = await Booking.findAll({
      where: {
        providerId: id,
        status: { [Op.in]: ['pending', 'confirmed'] },
        startAt: { [Op.lt]: dateEnd },
        endAt: { [Op.gt]: dateStart }
      }
    });

    const toMinutes = (time) => {
      const parts = time.split(':').map(Number);
      return parts[0] * 60 + parts[1];
    };

    const availabilityStart = toMinutes(availability.startTime);
    const availabilityEnd = toMinutes(availability.endTime);

    const slots = [];

    for (const service of services) {
      const duration = service.durationMinutes;

      for (
        let minute = availabilityStart;
        minute + duration <= availabilityEnd;
        minute += 30
      ) {
        const startAt = new Date(dateStart.getTime() + minute * 60000);
        const endAt = new Date(startAt.getTime() + duration * 60000);

        if (startAt <= new Date()) {
          continue;
        }

        const isBooked = bookings.some((booking) => {
          return (
            startAt < new Date(booking.endAt) &&
            endAt > new Date(booking.startAt)
          );
        });

        if (!isBooked) {
          slots.push({
            serviceId: service.id,
            serviceName: service.name,
            durationMinutes: duration,
            price: service.price,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString()
          });
        }
      }
    }

    return res.status(200).json({
      provider: {
        id: provider.id,
        name: provider.name
      },
      date,
      slots
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSlots };
