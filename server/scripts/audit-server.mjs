import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'eventhub-local-audit-secret-key-2026';
process.env.STORAGE_DRIVER = 'local';

const mongoServer = await MongoMemoryServer.create();
process.env.MONGO_URI = mongoServer.getUri();

const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { Organization } = await import('../src/models/Organization.js');
const { Event } = await import('../src/models/Event.js');
const { TicketCategory } = await import('../src/models/TicketCategory.js');
const { Registration } = await import('../src/models/Registration.js');
const { EVENT_MODES, EVENT_STATUSES, REGISTRATION_STATUSES, ROLES } = await import(
  '../src/utils/constants.js'
);

await connectDB(process.env.MONGO_URI);

const passwordHashDemo = await bcrypt.hash('DemoPass123!', 10);
const passwordHashAdmin = await bcrypt.hash('AdminPass123!', 10);

const demoOrg = await Organization.create({
  name: 'Acme Tech Community',
  email: 'demo@eventhub.local',
  phone: '+919876543210',
  passwordHash: passwordHashDemo,
  role: ROLES.ORG,
  description: 'Hosting developer summits, hackathons, and hands-on engineering workshops.',
  isActive: true,
});

await Organization.create({
  name: 'EventHub Platform Admin',
  email: 'admin@eventhub.local',
  phone: '+919999999999',
  passwordHash: passwordHashAdmin,
  role: ROLES.ADMIN,
  description: 'Platform moderation and operations team.',
  isActive: true,
});

const now = new Date();
const futureDate = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
const pastDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
const regStartOpen = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
const regEndOpen = new Date(futureDate.getTime() - 60 * 60 * 1000);

function baseFormFields() {
  return [
    {
      id: crypto.randomUUID(),
      key: 'full_name',
      label: 'Full Name',
      type: 'text',
      required: true,
      placeholder: 'Enter your full name',
      options: [],
      validation: { minLength: 2, maxLength: 100 },
      order: 0,
      isCore: true,
    },
    {
      id: crypto.randomUUID(),
      key: 'email',
      label: 'Email Address',
      type: 'email',
      required: true,
      placeholder: 'you@example.com',
      options: [],
      validation: {},
      order: 1,
      isCore: true,
    },
    {
      id: crypto.randomUUID(),
      key: 'phone',
      label: 'Phone Number',
      type: 'phone',
      required: false,
      placeholder: '+91 9876543210',
      options: [],
      validation: {},
      order: 2,
      isCore: true,
    },
    {
      id: crypto.randomUUID(),
      key: 'company',
      label: 'Company / College',
      type: 'text',
      required: true,
      placeholder: 'Acme Corp',
      options: [],
      order: 3,
      isCore: false,
    },
    {
      id: crypto.randomUUID(),
      key: 'role',
      label: 'Role',
      type: 'select',
      required: true,
      options: ['Student', 'Software Engineer', 'Tech Lead'],
      order: 4,
      isCore: false,
    },
  ];
}

// 1. Primary published event (Modern Hero, Open, 30 registrations)
const summitFields = baseFormFields();
const summit = await Event.create({
  organization: demoOrg._id,
  name: 'Tech Summit 2026',
  slug: 'tech-summit-2026',
  description:
    'A full-day engineering conference covering full-stack architecture, cloud-native systems, and practical AI engineering.',
  category: 'Conference',
  date: futureDate,
  startTime: '09:30',
  endTime: '17:30',
  mode: EVENT_MODES.HYBRID,
  venue: {
    name: 'Bengaluru Convention Center',
    address: '120 Residency Road, Bengaluru',
    mapLink: 'https://maps.google.com/?q=Bengaluru',
  },
  onlineLink: 'https://stream.eventhub.local/tech-summit-2026',
  organizer: { name: demoOrg.name, email: demoOrg.email, phone: demoOrg.phone },
  contact: { email: 'summit@acme.local', phone: '+919876543210' },
  status: EVENT_STATUSES.PUBLISHED,
  registrationStart: regStartOpen,
  registrationEnd: regEndOpen,
  maxRegistrations: 180,
  registrationCount: 30,
  landingPage: {
    template: 'modern-hero',
    theme: {
      primaryColor: '#4F46E5',
      secondaryColor: '#7C3AED',
      fontFamily: 'Inter',
      backgroundColor: '#F8FAFC',
      buttonStyle: 'rounded',
    },
    hero: {
      heading: 'Tech Summit 2026',
      subheading: 'Join 180+ engineers and builders for live talks, labs, and networking.',
      ctaText: 'Reserve Your Free Seat',
    },
    highlights: ['12 Technical Sessions', 'Live Q&A with Architects', 'Free Lunch & Mixer'],
    sections: [
      {
        id: crypto.randomUUID(),
        type: 'about',
        title: 'About Tech Summit 2026',
        enabled: true,
        order: 0,
        content: { body: 'A full day of architecture talks and practical engineering lessons.' },
      },
      {
        id: crypto.randomUUID(),
        type: 'schedule',
        title: 'Event Schedule',
        enabled: true,
        order: 1,
        content: {
          items: [
            { time: '09:30 AM', title: 'Opening Keynote', speaker: 'Ananya Rao', description: 'Scaling web apps.' },
            { time: '11:30 AM', title: 'Atomic MongoDB Patterns', speaker: 'Vikram Mehta', description: 'Zero-oversell seats.' },
          ],
        },
      },
      {
        id: crypto.randomUUID(),
        type: 'speakers',
        title: 'Speakers',
        enabled: true,
        order: 2,
        content: {
          items: [
            { name: 'Ananya Rao', role: 'Principal Architect', photo: '', bio: 'Distributed systems lead.' },
            { name: 'Vikram Mehta', role: 'Staff DB Engineer', photo: '', bio: 'MongoDB & storage internals.' },
          ],
        },
      },
      {
        id: crypto.randomUUID(),
        type: 'venue',
        title: 'Venue',
        enabled: true,
        order: 3,
        content: { showMap: true, instructions: 'Doors open at 08:45 AM.' },
      },
      {
        id: crypto.randomUUID(),
        type: 'faqs',
        title: 'FAQs',
        enabled: true,
        order: 4,
        content: {
          items: [{ question: 'Is this event free?', answer: 'Yes, 100% free.' }],
        },
      },
      {
        id: crypto.randomUUID(),
        type: 'contact',
        title: 'Contact',
        enabled: true,
        order: 5,
        content: { note: 'Reach out anytime.', email: 'summit@acme.local', phone: '+919876543210' },
      },
    ],
  },
  formFields: summitFields,
});

const summitTickets = await TicketCategory.insertMany([
  { event: summit._id, name: 'General Admission', description: 'Main stage access', quantity: 120, registeredCount: 15, isActive: true, order: 0 },
  { event: summit._id, name: 'Student Pass', description: 'Student pass', quantity: 60, registeredCount: 10, isActive: true, order: 1 },
  { event: summit._id, name: 'Workshop VIP', description: 'Hands-on lab pass', quantity: 30, registeredCount: 5, isActive: true, order: 2 },
]);

const regDocs = Array.from({ length: 30 }, (_, i) => {
  const t = summitTickets[i % summitTickets.length];
  const createdAt = new Date(now.getTime() - (i % 10) * 24 * 60 * 60 * 1000);
  return {
    event: summit._id,
    ticketCategory: t._id,
    registrationId: `EVT-SEED${1000 + i}`,
    answers: {
      [summitFields[0].id]: `Participant ${i + 1}`,
      [summitFields[1].id]: `attendee${i + 1}@example.com`,
      [summitFields[2].id]: `+9198000001${String(i).padStart(2, '0')}`,
      [summitFields[3].id]: 'Acme Corp',
      [summitFields[4].id]: 'Software Engineer',
    },
    answersSnapshot: [
      { fieldId: summitFields[0].id, label: 'Full Name', type: 'text', value: `Participant ${i + 1}` },
      { fieldId: summitFields[1].id, label: 'Email Address', type: 'email', value: `attendee${i + 1}@example.com` },
      { fieldId: summitFields[2].id, label: 'Phone Number', type: 'phone', value: `+9198000001${String(i).padStart(2, '0')}` },
      { fieldId: summitFields[3].id, label: 'Company / College', type: 'text', value: 'Acme Corp' },
      { fieldId: summitFields[4].id, label: 'Role', type: 'select', value: 'Software Engineer' },
    ],
    name: `Participant ${i + 1}`,
    email: `attendee${i + 1}@example.com`,
    phone: `+9198000001${String(i).padStart(2, '0')}`,
    status: REGISTRATION_STATUSES.CONFIRMED,
    emailSent: true,
    createdAt,
    updatedAt: createdAt,
  };
});
await Registration.insertMany(regDocs);

// 2. Additional states & templates for comprehensive UI audit
async function createAuditVariant({
  name,
  slug,
  template = 'modern-hero',
  date = futureDate,
  status = EVENT_STATUSES.PUBLISHED,
  registrationsClosed = false,
  registrationStart = regStartOpen,
  registrationEnd = regEndOpen,
  maxRegistrations = 50,
  registrationCount = 0,
  ticketQuantity = 50,
  ticketRegistered = 0,
  isTakenDown = false,
}) {
  const fields = baseFormFields();
  const ev = await Event.create({
    organization: demoOrg._id,
    name,
    slug,
    description: 'Audit variant event covering template and state rendering.',
    category: 'Meetup',
    date,
    startTime: '10:00',
    endTime: '16:00',
    mode: EVENT_MODES.ONLINE,
    onlineLink: 'https://meet.eventhub.local/room',
    organizer: { name: demoOrg.name, email: demoOrg.email, phone: demoOrg.phone },
    contact: { email: demoOrg.email, phone: demoOrg.phone },
    status,
    registrationsClosed,
    registrationStart,
    registrationEnd,
    maxRegistrations,
    registrationCount,
    isTakenDown,
    landingPage: {
      template,
      theme: {
        primaryColor: '#4F46E5',
        secondaryColor: '#7C3AED',
        fontFamily: 'Inter',
        backgroundColor: '#F8FAFC',
        buttonStyle: 'rounded',
      },
      hero: { heading: name, subheading: 'Testing layout and contrast across templates.', ctaText: 'Register Now' },
      highlights: ['Free Admission', 'Certificate Included'],
      sections: [
        { id: crypto.randomUUID(), type: 'about', title: 'About', enabled: true, order: 0, content: { body: 'Event overview details.' } },
      ],
    },
    formFields: fields,
  });
  await TicketCategory.create({
    event: ev._id,
    name: 'General Pass',
    description: 'Standard free pass',
    quantity: ticketQuantity,
    registeredCount: ticketRegistered,
    isActive: true,
    order: 0,
  });
  return ev;
}

await createAuditVariant({
  name: 'Minimal Classic Not Started',
  slug: 'state-not-started',
  template: 'minimal-classic',
  registrationStart: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
});
await createAuditVariant({
  name: 'Bold Gradient Closed Event',
  slug: 'state-closed-manual',
  template: 'bold-gradient',
  registrationsClosed: true,
});
await createAuditVariant({
  name: 'Sold Out Community Night',
  slug: 'state-sold-out',
  maxRegistrations: 10,
  registrationCount: 10,
  ticketQuantity: 10,
  ticketRegistered: 10,
});
await createAuditVariant({
  name: 'Past Ended Event',
  slug: 'state-ended',
  date: pastDate,
  registrationStart: new Date(pastDate.getTime() - 5 * 24 * 60 * 60 * 1000),
  registrationEnd: new Date(pastDate.getTime() - 60 * 60 * 1000),
});
await createAuditVariant({
  name: 'Taken Down Event',
  slug: 'removed-event',
  isTakenDown: true,
});
await createAuditVariant({
  name: 'Extraordinary Long Title Event Demonstrating Multi Word Wrapping Behaviour Across Narrow Mobile Screens Without Horizontal Overflow 2026 Edition',
  slug: 'long-text-event',
});

const app = createApp();
const server = app.listen(5000, () => {
  console.log(`AUDIT_SERVER_READY summitId=${summit._id}`);
});

async function stop() {
  server.close();
  await disconnectDB();
  await mongoServer.stop();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
