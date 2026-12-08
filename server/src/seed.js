import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { Event } from './models/Event.js';
import { Organization } from './models/Organization.js';
import { Registration } from './models/Registration.js';
import { TicketCategory } from './models/TicketCategory.js';
import { EVENT_MODES, EVENT_STATUSES, REGISTRATION_STATUSES, ROLES } from './utils/constants.js';

const BCRYPT_COST = 12;

async function upsertOrg({ name, email, phone, password, role, description }) {
  let org = await Organization.findOne({ email });
  if (!org) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    org = await Organization.create({
      name,
      email,
      phone,
      passwordHash,
      role,
      description,
      isActive: true,
    });
  }
  return org;
}

async function seed() {
  console.log(`Seeding EventHub database (${env.NODE_ENV})...`);
  await connectDB();

  const demoOrg = await upsertOrg({
    name: 'Acme Tech Community',
    email: 'demo@eventhub.local',
    phone: '+919876543210',
    password: 'DemoPass123!',
    role: ROLES.ORG,
    description: 'Hosting developer summits, hackathons, and hands-on engineering workshops.',
  });

  await upsertOrg({
    name: 'EventHub Platform Admin',
    email: 'admin@eventhub.local',
    phone: '+919999999999',
    password: 'AdminPass123!',
    role: ROLES.ADMIN,
    description: 'Platform moderation and operations team.',
  });

  const now = new Date();
  const summitDate = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
  const workshopDate = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);
  const regStart = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
  const regEnd = new Date(summitDate.getTime() - 60 * 60 * 1000);

  let summit = await Event.findOne({ slug: 'tech-summit-2026' });
  if (!summit) {
    const nameFieldId = crypto.randomUUID();
    const emailFieldId = crypto.randomUUID();
    const phoneFieldId = crypto.randomUUID();
    const orgFieldId = crypto.randomUUID();
    const roleFieldId = crypto.randomUUID();
    const tracksFieldId = crypto.randomUUID();

    summit = await Event.create({
      organization: demoOrg._id,
      name: 'Tech Summit 2026',
      slug: 'tech-summit-2026',
      description:
        'A full-day engineering conference covering full-stack architecture, cloud-native systems, and practical AI engineering.',
      category: 'Conference',
      date: summitDate,
      startTime: '09:30',
      endTime: '17:30',
      mode: EVENT_MODES.HYBRID,
      venue: {
        name: 'Bengaluru Convention Center',
        address: '120 Residency Road, Bengaluru',
        mapLink: 'https://maps.google.com/?q=Bengaluru',
      },
      onlineLink: 'https://stream.eventhub.local/tech-summit-2026',
      organizer: {
        name: demoOrg.name,
        email: demoOrg.email,
        phone: demoOrg.phone,
      },
      contact: {
        email: 'summit@acme.local',
        phone: '+919876543210',
      },
      status: EVENT_STATUSES.PUBLISHED,
      registrationsClosed: false,
      registrationStart: regStart,
      registrationEnd: regEnd,
      maxRegistrations: 180,
      registrationCount: 0,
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
          subheading:
            'Join 180+ engineers, architects, and builders for live talks, hands-on labs, and community networking.',
          ctaText: 'Reserve Your Free Seat',
        },
        highlights: [
          '12 Technical Sessions & Keynotes',
          'Live Q&A with Industry Architects',
          'Free Lunch & Networking Mixer',
        ],
        sections: [
          {
            id: crypto.randomUUID(),
            type: 'about',
            title: 'About Tech Summit 2026',
            enabled: true,
            order: 0,
            content: {
              body: 'Tech Summit 2026 brings together builders across web, backend, and AI infrastructure for one packed day of real-world architecture lessons and demos.',
            },
          },
          {
            id: crypto.randomUUID(),
            type: 'schedule',
            title: 'Event Schedule',
            enabled: true,
            order: 1,
            content: {
              items: [
                {
                  time: '09:30 AM',
                  title: 'Opening Keynote: Scaling Modern Web Apps',
                  speaker: 'Ananya Rao',
                  description: 'Lessons from handling high-concurrency traffic spikes.',
                },
                {
                  time: '11:15 AM',
                  title: 'Production MongoDB Schema & Transaction Patterns',
                  speaker: 'Vikram Mehta',
                  description: 'Designing atomic reservations without overselling.',
                },
                {
                  time: '02:00 PM',
                  title: 'Accessible Design Systems in Tailwind & React',
                  speaker: 'Priya Nair',
                  description: 'Shipping fast UI kits without sacrificing WCAG contrast.',
                },
              ],
            },
          },
          {
            id: crypto.randomUUID(),
            type: 'speakers',
            title: 'Featured Speakers',
            enabled: true,
            order: 2,
            content: {
              items: [
                { name: 'Ananya Rao', role: 'Principal Architect, CloudScale', photo: '', bio: '12+ years building distributed systems.' },
                { name: 'Vikram Mehta', role: 'Staff Database Engineer', photo: '', bio: 'Focuses on high-throughput data modeling.' },
                { name: 'Priya Nair', role: 'Design Engineering Lead', photo: '', bio: 'Advocate for inclusive web interfaces.' },
              ],
            },
          },
          {
            id: crypto.randomUUID(),
            type: 'venue',
            title: 'Venue & Live Stream',
            enabled: true,
            order: 3,
            content: {
              showMap: true,
              instructions: 'Doors open at 08:45 AM. Bring your EVT registration code for fast check-in.',
            },
          },
          {
            id: crypto.randomUUID(),
            type: 'faqs',
            title: 'Frequently Asked Questions',
            enabled: true,
            order: 4,
            content: {
              items: [
                {
                  question: 'Is this event really free?',
                  answer: 'Yes! All ticket categories are 100% free thanks to our community sponsors.',
                },
                {
                  question: 'Can I attend remotely?',
                  answer: 'Yes, this is a hybrid event. Select any ticket and we will share the stream link.',
                },
              ],
            },
          },
          {
            id: crypto.randomUUID(),
            type: 'contact',
            title: 'Contact Organizers',
            enabled: true,
            order: 5,
            content: {
              note: 'Questions about accessibility or group passes? Reach out anytime.',
              email: 'summit@acme.local',
              phone: '+919876543210',
            },
          },
        ],
      },
      formFields: [
        {
          id: nameFieldId,
          key: 'full_name',
          label: 'Full Name',
          type: 'text',
          required: true,
          placeholder: 'Enter your full name',
          helpText: '',
          options: [],
          validation: { minLength: 2, maxLength: 100 },
          order: 0,
          isCore: true,
        },
        {
          id: emailFieldId,
          key: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          placeholder: 'you@example.com',
          helpText: '',
          options: [],
          validation: {},
          order: 1,
          isCore: true,
        },
        {
          id: phoneFieldId,
          key: 'phone',
          label: 'Phone Number',
          type: 'phone',
          required: false,
          placeholder: '+91 9876543210',
          helpText: '',
          options: [],
          validation: {},
          order: 2,
          isCore: true,
        },
        {
          id: orgFieldId,
          key: 'company_or_college',
          label: 'Company / College',
          type: 'text',
          required: true,
          placeholder: 'e.g. Acme Corp / IIT',
          helpText: '',
          options: [],
          validation: { maxLength: 120 },
          order: 3,
          isCore: false,
        },
        {
          id: roleFieldId,
          key: 'role',
          label: 'Current Role',
          type: 'select',
          required: true,
          placeholder: 'Select your role',
          helpText: '',
          options: ['Student', 'Software Engineer', 'Tech Lead / Architect', 'Product / Design'],
          validation: {},
          order: 4,
          isCore: false,
        },
        {
          id: tracksFieldId,
          key: 'tracks',
          label: 'Tracks of Interest',
          type: 'checkbox',
          required: false,
          placeholder: '',
          helpText: 'Pick one or more tracks',
          options: ['Backend & Databases', 'Frontend & UI', 'AI Engineering'],
          validation: {},
          order: 5,
          isCore: false,
        },
      ],
    });
  }

  let tickets = await TicketCategory.find({ event: summit._id }).sort({ order: 1 });
  if (tickets.length === 0) {
    tickets = await TicketCategory.insertMany([
      {
        event: summit._id,
        name: 'General Admission',
        description: 'Full access to all main stage talks and networking lounge.',
        quantity: 120,
        registeredCount: 0,
        isActive: true,
        order: 0,
      },
      {
        event: summit._id,
        name: 'Student Pass',
        description: 'Free pass for university students and fresh graduates.',
        quantity: 60,
        registeredCount: 0,
        isActive: true,
        order: 1,
      },
      {
        event: summit._id,
        name: 'Workshop VIP',
        description: 'Includes hands-on lab seat and priority Q&A.',
        quantity: 30,
        registeredCount: 0,
        isActive: true,
        order: 2,
      },
    ]);
  }

  const existingRegCount = await Registration.countDocuments({ event: summit._id });
  if (existingRegCount === 0) {
    const firstNames = [
      'Aarav', 'Diya', 'Rohan', 'Sneha', 'Kabir', 'Meera', 'Arjun', 'Anjali', 'Vivaan', 'Kavya',
      'Siddharth', 'Neha', 'Aditya', 'Pooja', 'Karan', 'Ishita', 'Rahul', 'Tanya', 'Nikhil', 'Riya',
      'Pranav', 'Shruti', 'Manish', 'Nandini', 'Varun', 'Swati', 'Harsh', 'Komal', 'Dev', 'Aditi',
    ];
    const orgs = ['TechNova', 'IIT Bombay', 'CloudNine', 'CodeCraft', 'NIT Surathkal', 'PixelLabs'];
    const roles = ['Student', 'Software Engineer', 'Tech Lead / Architect', 'Product / Design'];
    const tracksList = ['Backend & Databases', 'Frontend & UI', 'AI Engineering'];

    const fields = summit.formFields;
    const fName = fields[0];
    const fEmail = fields[1];
    const fPhone = fields[2];
    const fOrg = fields[3];
    const fRole = fields[4];
    const fTracks = fields[5];

    const docs = [];
    const ticketIncrements = new Map();

    for (let i = 0; i < 30; i += 1) {
      const fullName = `${firstNames[i]} Sharma`;
      const email = `attendee${i + 1}@example.com`;
      const phone = `+919800000${String(100 + i).slice(-3)}`;
      const company = orgs[i % orgs.length];
      const role = roles[i % roles.length];
      const tracks = [tracksList[i % tracksList.length]];
      const chosenTicket = tickets[i % tickets.length];

      ticketIncrements.set(
        chosenTicket._id.toString(),
        (ticketIncrements.get(chosenTicket._id.toString()) || 0) + 1
      );

      const createdAt = new Date(now.getTime() - (i % 10) * 24 * 60 * 60 * 1000);

      const answersObj = {
        [fName.id]: fullName,
        [fEmail.id]: email,
        [fPhone.id]: phone,
        [fOrg.id]: company,
        [fRole.id]: role,
        [fTracks.id]: tracks,
      };

      docs.push({
        event: summit._id,
        ticketCategory: chosenTicket._id,
        registrationId: `EVT-SEED${String(1000 + i)}`,
        answers: answersObj,
        answersSnapshot: [
          { fieldId: fName.id, label: fName.label, type: fName.type, value: fullName },
          { fieldId: fEmail.id, label: fEmail.label, type: fEmail.type, value: email },
          { fieldId: fPhone.id, label: fPhone.label, type: fPhone.type, value: phone },
          { fieldId: fOrg.id, label: fOrg.label, type: fOrg.type, value: company },
          { fieldId: fRole.id, label: fRole.label, type: fRole.type, value: role },
          { fieldId: fTracks.id, label: fTracks.label, type: fTracks.type, value: tracks },
        ],
        name: fullName,
        email,
        phone,
        status: REGISTRATION_STATUSES.CONFIRMED,
        emailSent: true,
        createdAt,
        updatedAt: createdAt,
      });
    }

    await Registration.insertMany(docs);
    await Event.updateOne({ _id: summit._id }, { $set: { registrationCount: 30 } });
    for (const [tId, count] of ticketIncrements.entries()) {
      await TicketCategory.updateOne({ _id: tId }, { $set: { registeredCount: count } });
    }
  }

  let draftEvent = await Event.findOne({ slug: 'design-systems-workshop' });
  if (!draftEvent) {
    draftEvent = await Event.create({
      organization: demoOrg._id,
      name: 'Design Systems Workshop',
      slug: 'design-systems-workshop',
      description: 'Hands-on session covering tokens, accessible components, and Figma-to-Tailwind workflows.',
      category: 'Workshop',
      date: workshopDate,
      startTime: '14:00',
      endTime: '17:00',
      mode: EVENT_MODES.ONLINE,
      onlineLink: 'https://meet.eventhub.local/design-systems',
      organizer: { name: demoOrg.name, email: demoOrg.email, phone: demoOrg.phone },
      contact: { email: demoOrg.email, phone: demoOrg.phone },
      status: EVENT_STATUSES.DRAFT,
      registrationStart: now,
      registrationEnd: new Date(workshopDate.getTime() - 60 * 60 * 1000),
      maxRegistrations: 40,
      registrationCount: 0,
      landingPage: {
        template: 'minimal-classic',
        theme: {
          primaryColor: '#0EA5E9',
          secondaryColor: '#6366F1',
          fontFamily: 'Plus Jakarta Sans',
          backgroundColor: '#F8FAFC',
          buttonStyle: 'pill',
        },
        hero: {
          heading: 'Design Systems Workshop',
          subheading: 'Learn how to architect reusable UI kits in React & Tailwind CSS.',
          ctaText: 'Join Workshop',
        },
        highlights: ['Interactive Figma + React Session'],
        sections: [],
      },
      formFields: [
        {
          id: crypto.randomUUID(),
          key: 'full_name',
          label: 'Full Name',
          type: 'text',
          required: true,
          placeholder: 'Your name',
          options: [],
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
          order: 1,
          isCore: true,
        },
      ],
    });

    await TicketCategory.create({
      event: draftEvent._id,
      name: 'Workshop Seat',
      description: 'Live interactive online seat',
      quantity: 40,
      registeredCount: 0,
      isActive: true,
      order: 0,
    });
  }

  console.log('✅ Seed complete!');
  console.log('   Demo Org Login:  demo@eventhub.local  / DemoPass123!');
  console.log('   Admin Login:     admin@eventhub.local / AdminPass123!');
  console.log('   Published Event: /event/tech-summit-2026');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
