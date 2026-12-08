import mongoose from 'mongoose';
import { REGISTRATION_STATUSES } from '../utils/constants.js';

const answerSnapshotSchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    ticketCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TicketCategory',
      required: true,
    },
    registrationId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    answers: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Snapshot preserves field labels/types at registration time so later form edits never corrupt history
    answersSnapshot: {
      type: [answerSnapshotSchema],
      default: [],
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(REGISTRATION_STATUSES),
      default: REGISTRATION_STATUSES.CONFIRMED,
    },
    emailSent: {
      type: Boolean,
      default: false,
    },
    checkedIn: {
      type: Boolean,
      default: false,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Assumption: one registration per email per event (documented in README)
registrationSchema.index({ event: 1, email: 1 }, { unique: true });
registrationSchema.index({ event: 1, createdAt: -1 });
registrationSchema.index({ event: 1, ticketCategory: 1 });
registrationSchema.index({ event: 1, name: 1 });
registrationSchema.index({ event: 1, phone: 1 });

export const Registration = mongoose.model('Registration', registrationSchema);
