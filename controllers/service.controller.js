
const { z } = require('zod');
const { Service, User } = require('../models');

const createSchema = z.object({
  name: z.string().min(2),
  durationMinutes: z.number().int().positive(),
  price: z.number().positive(),
  providerId: z.number().int().positive().optional()
});

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  durationMinutes: z.number().int().positive().optional(),
  price: z.number().positive().optional()
}).refine(data => Object.keys(data).length > 0);

const idSchema = z.object({
  id: z.coerce.number().int().positive()
});

const getServices = async (req, res, next) => {
  try {
    const services = await Service.findAll({
      include: [{
        model: User,
        as: 'provider',
        attributes: ['id', 'name']
      }]
    });

    res.status(200).json({ services });
  } catch (error) {
    next(error);
  }
};

const createService = async (req, res, next) => {
  try {
    const result = createSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({ errors: result.error.issues });
    }

    let providerId;

    if (req.user.role === 'provider') {
      providerId = req.user.id;
    } else {
      providerId = result.data.providerId;

      if (!providerId) {
        return res.status(400).json({
          message: 'Provider ID is required'
        });
      }

      const provider = await User.findOne({
        where: { id: providerId, role: 'provider' }
      });

      if (!provider) {
        return res.status(404).json({
          message: 'Provider not found'
        });
      }
    }

    const service = await Service.create({
      name: result.data.name,
      durationMinutes: result.data.durationMinutes,
      price: result.data.price,
      providerId
    });

    res.status(201).json({
      message: 'Service created successfully',
      service
    });
  } catch (error) {
    next(error);
  }
};

const updateService = async (req, res, next) => {
  try {
    const idResult = idSchema.safeParse(req.params);
    const bodyResult = updateSchema.safeParse(req.body);

    if (!idResult.success || !bodyResult.success) {
      return res.status(400).json({
        message: 'Invalid service details'
      });
    }

    const service = await Service.findByPk(idResult.data.id);

    if (!service) {
      return res.status(404).json({
        message: 'Service not found'
      });
    }

    if (
      req.user.role !== 'admin' &&
      service.providerId !== req.user.id
    ) {
      return res.status(403).json({
        message: 'You cannot update this service'
      });
    }

    await service.update(bodyResult.data);

    res.status(200).json({
      message: 'Service updated successfully',
      service
    });
  } catch (error) {
    next(error);
  }
};

const deleteService = async (req, res, next) => {
  try {
    const result = idSchema.safeParse(req.params);

    if (!result.success) {
      return res.status(400).json({
        message: 'Invalid service ID'
      });
    }

    const service = await Service.findByPk(result.data.id);

    if (!service) {
      return res.status(404).json({
        message: 'Service not found'
      });
    }

    if (
      req.user.role !== 'admin' &&
      service.providerId !== req.user.id
    ) {
      return res.status(403).json({
        message: 'You cannot delete this service'
      });
    }

    await service.destroy();

    res.status(200).json({
      message: 'Service deleted successfully'
    });
  } catch (error) {
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({
        message: 'This service is linked to existing bookings and cannot be deleted'
      });
    }

    next(error);
  }
};

module.exports = {
  getServices,
  createService,
  updateService,
  deleteService
};
