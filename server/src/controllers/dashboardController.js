import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { EVENT_STATUSES, REGISTRATION_STATUSES, sendSuccess } from '../utils/constants.js';
import { combineDateAndTime } from '../utils/eventState.js';

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const orgId = req.user.id;
  const now = new Date();

  const events = await Event.find({ organization: orgId })
    .select('name slug date startTime endTime mode status registrationCount maxRegistrations bannerUrl isTakenDown createdAt')
    .lean();

  const eventIds = events.map((e) => e._id);

  const [totalConfirmedRegs, recentRegistrations] = await Promise.all([
    eventIds.length > 0
      ? Registration.countDocuments({
          event: { $in: eventIds },
          status: REGISTRATION_STATUSES.CONFIRMED,
        })
      : 0,
    eventIds.length > 0
      ? Registration.find({ event: { $in: eventIds } })
          .sort({ createdAt: -1 })
          .limit(8)
          .populate('event', 'name slug')
          .populate('ticketCategory', 'name')
          .select('registrationId name email status createdAt event ticketCategory')
          .lean()
      : [],
  ]);

  const upcoming = [];
  const past = [];
  let activeEvents = 0;

  for (const ev of events) {
    const endDt = combineDateAndTime(ev.date, ev.endTime || '23:59');
    const isPast = endDt ? endDt < now : new Date(ev.date) < now;

    if (ev.status === EVENT_STATUSES.PUBLISHED && !ev.isTakenDown && !isPast) {
      activeEvents += 1;
    }

    if (isPast || ev.status === EVENT_STATUSES.CANCELLED) {
      past.push(ev);
    } else {
      upcoming.push(ev);
    }
  }

  upcoming.sort((a, b) => new Date(a.date) - new Date(b.date));
  past.sort((a, b) => new Date(b.date) - new Date(a.date));

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      totalEvents: events.length,
      activeEvents,
      totalRegistrations: totalConfirmedRegs,
      upcoming: upcoming.slice(0, 6),
      past: past.slice(0, 6),
      recentRegistrations,
    },
    message: 'Dashboard summary fetched successfully',
  });
});
