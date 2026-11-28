import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { ContactMessageService } from '../Service/ContactMessageService.js';
import { documentId, recordActivity } from './ControllerUtils.js';

export const ContactMessageController = {
  async createPublic(req, res) {
    // Honeypot field: bots that fill every field are silently accepted.
    if (req.validated.body.website) {
      return sendCreated(res, { received: true }, 'Thank you. Your message has been received.');
    }
    const { website: _website, ...payload } = req.validated.body;
    await ContactMessageService.create(payload);
    return sendCreated(
      res,
      { received: true },
      'Thank you. Your message has been received.',
    );
  },

  async list(req, res) {
    const result = await ContactMessageService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Contact messages loaded.',
      pagination: result.pagination,
    });
  },

  async get(req, res) {
    const message = await ContactMessageService.get(req.validated.params.id);
    return sendSuccess(res, message, { message: 'Contact message loaded.' });
  },

  async updateNotes(req, res) {
    const message = await ContactMessageService.updateNotes(
      req.validated.params.id,
      req.validated.body.adminNotes,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'contact_message',
      resourceId: documentId(message),
      description: 'Updated contact message notes.',
    });
    return sendSuccess(res, message, { message: 'Contact message updated.' });
  },

  async markRead(req, res) {
    const message = await ContactMessageService.markRead(req.validated.params.id);
    await recordActivity(req, {
      action: 'update',
      resource: 'contact_message',
      resourceId: documentId(message),
      description: 'Marked contact message as read.',
      metadata: { status: message.status },
    });
    return sendSuccess(res, message, { message: 'Message marked as read.' });
  },

  async markResolved(req, res) {
    const message = await ContactMessageService.markResolved(req.validated.params.id);
    await recordActivity(req, {
      action: 'update',
      resource: 'contact_message',
      resourceId: documentId(message),
      description: 'Marked contact message as resolved.',
      metadata: { status: message.status },
    });
    return sendSuccess(res, message, { message: 'Message marked as resolved.' });
  },

  async archive(req, res) {
    const message = await ContactMessageService.archive(req.validated.params.id);
    await recordActivity(req, {
      action: 'archive',
      resource: 'contact_message',
      resourceId: documentId(message),
      description: 'Archived contact message.',
      metadata: { status: message.status },
    });
    return sendSuccess(res, message, { message: 'Message archived.' });
  },

  async delete(req, res) {
    const message = await ContactMessageService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'contact_message',
      resourceId: documentId(message),
      description: `Deleted contact message from ${message.email}.`,
    });
    return sendDeleted(res, 'Contact message deleted.');
  },
};
