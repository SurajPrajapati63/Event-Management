import mongoose from 'mongoose';
import { Registration } from '../models/Registration.js';
import { TicketCategory } from '../models/TicketCategory.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/constants.js';
import { attachTicketRemaining } from '../utils/eventState.js';

export const listTickets = asyncHandler(async (req, res) => {
  const tickets = await TicketCategory.find({ event: req.event._id })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  return sendSuccess(res, {
    statusCode: 200,
    data: { tickets: attachTicketRemaining(req.event, tickets) },
    message: 'Ticket categories fetched successfully',
  });
});

export const createTicket = asyncHandler(async (req, res) => {
  const existingCount = await TicketCategory.countDocuments({ event: req.event._id });
  const ticket = await TicketCategory.create({
    ...req.body,
    event: req.event._id,
    order: req.body.order ?? existingCount,
    registeredCount: 0,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: { ticket: attachTicketRemaining(req.event, [ticket])[0] },
    message: 'Ticket category created successfully',
  });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const { ticketId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new ApiError(404, 'Ticket category not found');
  }

  const ticket = await TicketCategory.findOne({ _id: ticketId, event: req.event._id });
  if (!ticket) {
    throw new ApiError(404, 'Ticket category not found');
  }

  if (req.body.quantity !== undefined && req.body.quantity < ticket.registeredCount) {
    throw new ApiError(
      400,
      `Cannot reduce ticket quantity (${req.body.quantity}) below current registered count (${ticket.registeredCount})`,
      [
        {
          field: 'quantity',
          message: `Must be at least ${ticket.registeredCount} (already registered)`,
        },
      ]
    );
  }

  Object.assign(ticket, req.body);
  await ticket.save();

  return sendSuccess(res, {
    statusCode: 200,
    data: { ticket: attachTicketRemaining(req.event, [ticket])[0] },
    message: 'Ticket category updated successfully',
  });
});

export const deleteTicket = asyncHandler(async (req, res) => {
  const { ticketId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new ApiError(404, 'Ticket category not found');
  }

  const ticket = await TicketCategory.findOne({ _id: ticketId, event: req.event._id });
  if (!ticket) {
    throw new ApiError(404, 'Ticket category not found');
  }

  const hasRegistrations =
    ticket.registeredCount > 0 || Boolean(await Registration.exists({ ticketCategory: ticket._id }));

  if (hasRegistrations) {
    throw new ApiError(
      409,
      'Cannot delete a ticket category that already has registrations. Deactivate it instead so history is preserved.'
    );
  }

  await ticket.deleteOne();

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: 'Ticket category deleted successfully',
  });
});

export const reorderTickets = asyncHandler(async (req, res) => {
  const { orderedIds } = req.body;
  const tickets = await TicketCategory.find({ event: req.event._id });
  const validIds = new Set(tickets.map((t) => t._id.toString()));

  for (const id of orderedIds) {
    if (!validIds.has(id)) {
      throw new ApiError(400, 'One or more ticket IDs do not belong to this event');
    }
  }

  const ops = orderedIds.map((id, index) => ({
    updateOne: {
      filter: { _id: id, event: req.event._id },
      update: { $set: { order: index } },
    },
  }));

  if (ops.length > 0) {
    await TicketCategory.bulkWrite(ops);
  }

  const updated = await TicketCategory.find({ event: req.event._id })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  return sendSuccess(res, {
    statusCode: 200,
    data: { tickets: attachTicketRemaining(req.event, updated) },
    message: 'Ticket categories reordered',
  });
});
