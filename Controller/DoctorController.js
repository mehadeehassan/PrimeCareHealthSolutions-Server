import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { DoctorService } from '../Service/DoctorService.js';
import {
  displayName,
  documentId,
  recordActivity,
  statusAction,
} from './ControllerUtils.js';

export const DoctorController = {
  async listPublic(req, res) {
    const result = await DoctorService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Doctors loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await DoctorService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Doctors loaded.',
      pagination: result.pagination,
    });
  },

  async getPublic(req, res) {
    const doctor = await DoctorService.get(req.validated.params.slug, true);
    return sendSuccess(res, doctor, { message: 'Doctor loaded.' });
  },

  async getAdmin(req, res) {
    const doctor = await DoctorService.get(req.validated.params.id, false);
    return sendSuccess(res, doctor, { message: 'Doctor loaded.' });
  },

  async create(req, res) {
    const doctor = await DoctorService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'doctor',
      resourceId: documentId(doctor),
      description: `Created doctor ${displayName(doctor)}.`,
      metadata: { status: doctor.status },
    });
    return sendCreated(res, doctor, 'Doctor created.');
  },

  async update(req, res) {
    const doctor = await DoctorService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'doctor',
      resourceId: documentId(doctor),
      description: `Updated doctor ${displayName(doctor)}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, doctor, { message: 'Doctor updated.' });
  },

  async delete(req, res) {
    const doctor = await DoctorService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'doctor',
      resourceId: documentId(doctor),
      description: `Deleted doctor ${displayName(doctor)}.`,
    });
    return sendDeleted(res, 'Doctor deleted.');
  },

  async setStatus(req, res) {
    const doctor = await DoctorService.setStatus(
      req.validated.params.id,
      req.validated.body.status,
      req.auth.user,
    );
    await recordActivity(req, {
      action: statusAction(doctor.status),
      resource: 'doctor',
      resourceId: documentId(doctor),
      description: `Changed doctor ${displayName(doctor)} status to ${doctor.status}.`,
      metadata: { status: doctor.status },
    });
    return sendSuccess(res, doctor, { message: 'Doctor status updated.' });
  },

  async setFeatured(req, res) {
    const doctor = await DoctorService.setFeatured(
      req.validated.params.id,
      req.validated.body.featured,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'doctor',
      resourceId: documentId(doctor),
      description: `Set doctor ${displayName(doctor)} featured=${doctor.featured}.`,
      metadata: { featured: doctor.featured },
    });
    return sendSuccess(res, doctor, { message: 'Doctor featured status updated.' });
  },
};
