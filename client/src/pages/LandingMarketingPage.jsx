import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  FileSpreadsheet,
  LayoutTemplate,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';

const FEATURES = [
  {
    icon: LayoutTemplate,
    title: 'No-Code Landing Page Builder',
    desc: 'Pick a template, customize colors & fonts, add schedule, speakers, sponsors, and FAQs with instant live preview.',
  },
  {
    icon: Sparkles,
    title: 'Dynamic Registration Forms',
    desc: 'Design custom fields (text, dropdowns, radio, checkboxes, dates, file uploads) validated automatically on client & server.',
  },
  {
    icon: Ticket,
    title: 'Atomic Seat Capacity',
    desc: 'Define free ticket categories with capacity limits and prevent overselling even under concurrent registration spikes.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Live Dashboard & CSV Export',
    desc: 'Search, filter, inspect participant answers, resend confirmation emails, and stream Excel-safe CSV exports.',
  },
  {
    icon: CalendarCheck2,
    title: 'Instant Confirmation & Tickets',
    desc: 'Attendees get a unique EVT-XXXXXXXX code, .ics calendar invite, and downloadable QR-coded PDF pass.',
  },
  {
    icon: ShieldCheck,
    title: 'Built-in Security Controls',
    desc: 'httpOnly cookie auth, strict tenant isolation, XSS sanitization, rate limiting, and formula-safe exports.',
  },
];

export function LandingMarketingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-sm font-bold shadow-sm">
              E
            </span>
            <span>EventHub</span>
          </Link>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button>
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost">Log In</Button>
                </Link>
                <Link to="/signup">
                  <Button>
                    Get Started Free
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-indigo-50/70 via-white to-white py-20 sm:py-28">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              All-in-one free event &amp; registration platform
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl leading-[1.1]">
              Launch event pages &amp; collect registrations in minutes.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base text-slate-600 sm:text-lg leading-relaxed">
              EventHub gives organizations a no-code landing page builder, dynamic registration forms,
              free ticket categories with concurrency-safe capacity, and real-time participant analytics.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? '/dashboard/events/new' : '/signup'}>
                <Button size="lg">
                  {user ? 'Create an Event' : 'Create Organization Account'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/event/tech-summit-2026" className="hidden sm:inline-block">
                <Button size="lg" variant="outline">
                  View Sample Event
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything an organizer needs from draft to check-in
            </h2>
            <p className="mt-3 text-slate-600">
              Built with clean workflows, instant live previews, and production-grade reliability.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft transition-shadow hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{feat.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
        EventHub &mdash; Built for effortless community &amp; conference registrations.
      </footer>
    </div>
  );
}
