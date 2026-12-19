
const { z } = require('zod');
const { Availability, User } = require('../models');

const availabilitySchema = z.object({
  availability: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
      endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
    }).refine(item => item.startTime < item.endTime, {
      message: 'End time must be after start time'
    })
  ).min(1)
});

const setAvailability = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid provider ID'
      });
    }

    const result = availabilitySchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: 'Invalid availability details',
        errors: result.error.issues
      });
    }

    if (req.user.role === 'provider' && req.user.id !== id) {
      return res.status(403).json({
        message: 'You can only manage your own availability'
      });
    }

    const provider = await User.findOne({
      where: { id, role: 'provider' }
    });

    if (!provider) {
      return res.status(404).json({
        message: 'Provider not found'
      });
    }

    const days = result.data.availability.map(item => item.dayOfWeek);

    if (new Set(days).size !== days.length) {
      return res.status(400).json({
        message: 'Each day can only appear once'
      });
    }

    const records = result.data.availability.map(item => ({
      providerId: id,
      dayOfWeek: item.dayOfWeek,
      startTime: item.startTime,
      endTime: item.endTime
    }));

    const savedAvailability = await Availability.sequelize.transaction(
      async transaction => {
        await Availability.destroy({
          where: { providerId: id },
          transaction
        });

        return Availability.bulkCreate(records, { transaction });
      }
    );

    return res.status(200).json({
      message: 'Availability updated successfully',
      availability: savedAvailability
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { setAvailability };
