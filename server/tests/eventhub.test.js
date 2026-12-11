import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'eventhub-jest-supertest-secret-key-2026';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_EXPIRES_IN = '30d';
process.env.STORAGE_DRIVER = 'local';

const { createApp } = await import('../src/app.js');
const { Organization } = await import('../src/models/Organization.js');
const { Event } = await import('../src/models/Event.js');
const { TicketCategory } = await import('../src/models/TicketCategory.js');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('EventHub API Integration & Concurrency Tests', () => {
  let orgACookie;
  let orgBCookie;
  let orgAId;
  let adminCookie;

  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const regStart = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const regEnd = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();

  test('Auth: signup, mass-assignment block, duplicate email 409, login, and deactivation rejection', async () => {
    // Reject mass assignment of role=admin
    const badSignup = await request(app).post('/api/v1/auth/register').send({
      name: 'Evil Org',
      email: 'evil@example.com',
      password: 'Password123',
      role: 'admin',
    });
    expect(badSignup.status).toBe(400);

    // Valid signup Org A
    const signupA = await request(app).post('/api/v1/auth/register').send({
      name: 'Org Alpha',
      email: 'Alpha@Example.com',
      password: 'Password123',
      phone: '+919876543210',
    });
    expect(signupA.status).toBe(201);
    expect(signupA.body.data.organization.email).toBe('alpha@example.com');
    expect(signupA.body.data.organization.passwordHash).toBeUndefined();
    orgACookie = signupA.headers['set-cookie'];
    const authCookie = orgACookie.find((cookie) => cookie.startsWith('accessToken='));
    expect(authCookie).toContain('Max-Age=2592000');
    const token = authCookie.split(';', 1)[0].slice('accessToken='.length);
    const decodedToken = jwt.decode(token);
    expect(decodedToken.exp - decodedToken.iat).toBe(30 * 24 * 60 * 60);
    orgAId = signupA.body.data.organization.id;

    // Duplicate email -> 409
    const dupSignup = await request(app).post('/api/v1/auth/register').send({
      name: 'Org Alpha Clone',
      email: 'alpha@example.com',
      password: 'Password123',
    });
    expect(dupSignup.status).toBe(409);

    // Wrong password -> generic 401
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alpha@example.com',
      password: 'WrongPassword123',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.message).toBe('Invalid email or password');

    // Signup Org B
    const signupB = await request(app).post('/api/v1/auth/register').send({
      name: 'Org Beta',
      email: 'beta@example.com',
      password: 'Password123',
    });
    expect(signupB.status).toBe(201);
    orgBCookie = signupB.headers['set-cookie'];

    // Create admin directly in DB & log in
    const bcrypt = (await import('bcrypt')).default;
    await Organization.create({
      name: 'Super Admin',
      email: 'super@example.com',
      passwordHash: await bcrypt.hash('AdminPass123', 10),
      role: 'admin',
      isActive: true,
    });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'super@example.com',
      password: 'AdminPass123',
    });
    expect(adminLogin.status).toBe(200);
    adminCookie = adminLogin.headers['set-cookie'];

    // Deactivate Org B -> existing session rejected on next request
    const deactivate = await request(app)
      .patch(`/api/v1/admin/organizations/${signupB.body.data.organization.id}/active`)
      .set('Cookie', adminCookie)
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);

    const betaMe = await request(app).get('/api/v1/auth/me').set('Cookie', orgBCookie);
    expect(betaMe.status).toBe(403);

    // Re-activate Org B for ownership tests
    await request(app)
      .patch(`/api/v1/admin/organizations/${signupB.body.data.organization.id}/active`)
      .set('Cookie', adminCookie)
      .send({ isActive: true });
  });

  test('Slug uniqueness, publish checklist validation, and ownership isolation (404)', async () => {
    const ev1 = await request(app)
      .post('/api/v1/events')
      .set('Cookie', orgACookie)
      .send({
        name: 'Developer Meetup',
        date: futureDate,
        startTime: '10:00',
        endTime: '16:00',
        mode: 'online',
        registrationStart: regStart,
        registrationEnd: regEnd,
        maxRegistrations: 50,
      });
    expect(ev1.status).toBe(201);
    expect(ev1.body.data.event.slug).toBe('developer-meetup');

    const ev2 = await request(app)
      .post('/api/v1/events')
      .set('Cookie', orgACookie)
      .send({
        name: 'Developer Meetup',
        date: futureDate,
        startTime: '10:00',
        endTime: '16:00',
        mode: 'online',
        registrationStart: regStart,
        registrationEnd: regEnd,
        maxRegistrations: 50,
      });
    expect(ev2.status).toBe(201);
    expect(ev2.body.data.event.slug).toBe('developer-meetup-2');

    const eventId = ev1.body.data.event._id;

    // Org B cannot access Org A's event -> returns 404 (not 403)
    const crossGet = await request(app).get(`/api/v1/events/${eventId}`).set('Cookie', orgBCookie);
    expect(crossGet.status).toBe(404);

    // Draft event returns 404 on public route
    const pubDraft = await request(app).get('/api/v1/public/events/developer-meetup');
    expect(pubDraft.status).toBe(404);

    // Publish fails without active ticket category
    const failPub = await request(app)
      .patch(`/api/v1/events/${eventId}/status`)
      .set('Cookie', orgACookie)
      .send({ action: 'publish' });
    expect(failPub.status).toBe(400);
    expect(failPub.body.errors.some((e) => e.field === 'tickets')).toBe(true);
  });

  test('Capacity race: 50 parallel registrations on a 10-seat category -> exactly 10 succeed', async () => {
    const evRes = await request(app)
      .post('/api/v1/events')
      .set('Cookie', orgACookie)
      .send({
        name: 'Concurrency Race Conf',
        date: futureDate,
        startTime: '09:00',
        endTime: '18:00',
        mode: 'offline',
        registrationStart: regStart,
        registrationEnd: regEnd,
        maxRegistrations: 10,
      });
    expect(evRes.status).toBe(201);
    const event = evRes.body.data.event;

    const ticketRes = await request(app)
      .post(`/api/v1/events/${event._id}/tickets`)
      .set('Cookie', orgACookie)
      .send({ name: 'Limited Pass', quantity: 10 });
    expect(ticketRes.status).toBe(201);
    const ticket = ticketRes.body.data.ticket;

    const pubRes = await request(app)
      .patch(`/api/v1/events/${event._id}/status`)
      .set('Cookie', orgACookie)
      .send({ action: 'publish' });
    expect(pubRes.status).toBe(200);

    const [nameField, emailField] = event.formFields;

    // Fire 50 simultaneous registrations for 10 seats
    const requests = Array.from({ length: 50 }, (_, idx) =>
      request(app)
        .post(`/api/v1/public/events/${event.slug}/register`)
        .send({
          ticketCategoryId: ticket._id,
          answers: {
            [nameField.id]: `Racer ${idx}`,
            [emailField.id]: `racer${idx}@example.com`,
          },
        })
    );

    const responses = await Promise.all(requests);
    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes.length).toBe(10);
    expect(conflicts.length).toBe(40);

    const dbEvent = await Event.findById(event._id);
    const dbTicket = await TicketCategory.findById(ticket._id);
    expect(dbEvent.registrationCount).toBe(10);
    expect(dbTicket.registeredCount).toBe(10);

    // Cancelling one registration frees 1 seat
    const oneRegId = successes[0].body.data.registration.id;
    const cancelRes = await request(app)
      .patch(`/api/v1/events/${event._id}/registrations/${oneRegId}/cancel`)
      .set('Cookie', orgACookie);
    expect(cancelRes.status).toBe(200);

    const nextReg = await request(app)
      .post(`/api/v1/public/events/${event.slug}/register`)
      .send({
        ticketCategoryId: ticket._id,
        answers: {
          [nameField.id]: 'Waitlist Winner',
          [emailField.id]: 'winner@example.com',
        },
      });
    expect(nextReg.status).toBe(201);
  });

  test('Dynamic validation + CSV formula injection neutralization', async () => {
    const evRes = await request(app)
      .post('/api/v1/events')
      .set('Cookie', orgACookie)
      .send({
        name: 'Validation & CSV Event',
        date: futureDate,
        startTime: '09:00',
        endTime: '17:00',
        mode: 'online',
        registrationStart: regStart,
        registrationEnd: regEnd,
        maxRegistrations: 25,
      });
    const event = evRes.body.data.event;

    const customFields = [
      ...event.formFields,
      {
        id: 'custom_track',
        key: 'track',
        label: 'Track',
        type: 'select',
        required: true,
        options: ['Backend', 'Frontend'],
        order: 3,
        isCore: false,
      },
    ];

    const formRes = await request(app)
      .put(`/api/v1/events/${event._id}/form`)
      .set('Cookie', orgACookie)
      .send({ formFields: customFields });
    expect(formRes.status).toBe(200);

    const ticketRes = await request(app)
      .post(`/api/v1/events/${event._id}/tickets`)
      .set('Cookie', orgACookie)
      .send({ name: 'Standard', quantity: 25 });
    const ticket = ticketRes.body.data.ticket;

    await request(app)
      .patch(`/api/v1/events/${event._id}/status`)
      .set('Cookie', orgACookie)
      .send({ action: 'publish' });

    const [nameField, emailField] = event.formFields;

    // Invalid option & unknown field rejected
    const invalidReg = await request(app)
      .post(`/api/v1/public/events/${event.slug}/register`)
      .send({
        ticketCategoryId: ticket._id,
        answers: {
          [nameField.id]: 'Valid Name',
          [emailField.id]: 'valid@example.com',
          custom_track: 'NonExistentOption',
          unknown_injected_key: 'hack',
        },
      });
    expect(invalidReg.status).toBe(400);

    // Formula injection attempt in name
    const formulaReg = await request(app)
      .post(`/api/v1/public/events/${event.slug}/register`)
      .send({
        ticketCategoryId: ticket._id,
        answers: {
          [nameField.id]: '=CMD("calc")',
          [emailField.id]: 'formula@example.com',
          custom_track: 'Backend',
        },
      });
    expect(formulaReg.status).toBe(201);

    // Duplicate email -> 409
    const dupReg = await request(app)
      .post(`/api/v1/public/events/${event.slug}/register`)
      .send({
        ticketCategoryId: ticket._id,
        answers: {
          [nameField.id]: 'Another Name',
          [emailField.id]: 'formula@example.com',
          custom_track: 'Frontend',
        },
      });
    expect(dupReg.status).toBe(409);

    // CSV export must neutralize '=CMD("calc")
    const csvRes = await request(app)
      .get(`/api/v1/events/${event._id}/registrations/export`)
      .set('Cookie', orgACookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=CMD(\"\"calc\"\")");

    // QR PDF ticket generation
    const pdfRes = await request(app).get(
      `/api/v1/public/registrations/${formulaReg.body.data.registration.registrationId}/ticket`
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Admin takedown hides public event (404)
    const td = await request(app)
      .patch(`/api/v1/admin/events/${event._id}/takedown`)
      .set('Cookie', adminCookie)
      .send({ isTakenDown: true, reason: 'Test takedown' });
    expect(td.status).toBe(200);

    const hiddenPublic = await request(app).get(`/api/v1/public/events/${event.slug}`);
    expect(hiddenPublic.status).toBe(404);
    expect(orgAId).toBeTruthy();
  });
});
