import mongoose from 'mongoose';
import {
  EVENT_MODES,
  EVENT_STATUSES,
  FORM_FIELD_TYPES,
  LANDING_TEMPLATES,
  SECTION_TYPES,
} from '../utils/constants.js';

const sectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: SECTION_TYPES, required: true },
    title: { type: String, trim: true, default: '' },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    content: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const formFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: FORM_FIELD_TYPES, required: true },
    required: { type: Boolean, default: false },
    placeholder: { type: String, trim: true, default: '', maxlength: 200 },
    helpText: { type: String, trim: true, default: '', maxlength: 300 },
    options: { type: [String], default: [] },
    validation: {
      minLength: { type: Number },
      maxLength: { type: Number },
      min: { type: Number },
      max: { type: Number },
      pattern: { type: String },
    },
    order: { type: Number, default: 0 },
    isCore: { type: Boolean, default: false },
  },
  { _id: false }
);

const mediaAssetSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 5000,
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
      maxlength: 60,
    },
    date: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      trim: true,
      default: '09:00',
    },
    endTime: {
      type: String,
      trim: true,
      default: '17:00',
    },
    mode: {
      type: String,
      enum: Object.values(EVENT_MODES),
      default: EVENT_MODES.OFFLINE,
    },
    venue: {
      name: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      mapLink: { type: String, trim: true, default: '' },
    },
    onlineLink: {
      type: String,
      trim: true,
      default: '',
    },
    organizer: {
      name: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, lowercase: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    contact: {
      email: { type: String, trim: true, lowercase: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    bannerUrl: { type: String, default: '' },
    bannerPublicId: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    logoPublicId: { type: String, default: '' },
    images: { type: [mediaAssetSchema], default: [] },
    videoUrl: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: Object.values(EVENT_STATUSES),
      default: EVENT_STATUSES.DRAFT,
      index: true,
    },
    registrationsClosed: {
      type: Boolean,
      default: false,
    },
    registrationStart: {
      type: Date,
      default: null,
    },
    registrationEnd: {
      type: Date,
      default: null,
    },
    maxRegistrations: {
      type: Number,
      min: 1,
      default: 100,
    },
    registrationCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    isTakenDown: {
      type: Boolean,
      default: false,
      index: true,
    },
    takenDownReason: {
      type: String,
      trim: true,
      default: '',
    },
    landingPage: {
      template: {
        type: String,
        enum: LANDING_TEMPLATES,
        default: 'modern-hero',
      },
      theme: {
        primaryColor: { type: String, default: '#4F46E5' },
        secondaryColor: { type: String, default: '#7C3AED' },
        fontFamily: { type: String, default: 'Inter' },
        backgroundColor: { type: String, default: '#F8FAFC' },
        buttonStyle: { type: String, enum: ['rounded', 'pill', 'square'], default: 'rounded' },
      },
      hero: {
        heading: { type: String, trim: true, default: '' },
        subheading: { type: String, trim: true, default: '' },
        ctaText: { type: String, trim: true, default: 'Register Now' },
      },
      highlights: { type: [String], default: [] },
      sections: { type: [sectionSchema], default: [] },
    },
    formFields: {
      type: [formFieldSchema],
      default: [],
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

eventSchema.index({ organization: 1, createdAt: -1 });
eventSchema.index({ status: 1, isTakenDown: 1 });

export const Event = mongoose.model('Event', eventSchema);
