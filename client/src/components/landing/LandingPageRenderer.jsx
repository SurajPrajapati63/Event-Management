import { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Users,
} from 'lucide-react';
import { formatDate, getContrastTextColor, resolveMediaUrl } from '../../lib/utils';

function stripTagsForSafeText(html) {
  if (!html) return '';
  return String(html).replace(/<[^>]+>/g, '');
}

function getButtonRadius(buttonStyle) {
  if (buttonStyle === 'pill') return 'rounded-full';
  if (buttonStyle === 'square') return 'rounded-md';
  return 'rounded-xl';
}

function hasSectionContent(section, event) {
  const c = section.content || {};
  switch (section.type) {
    case 'about':
      return Boolean((c.body || event?.description || '').trim());
    case 'schedule':
      return Array.isArray(c.items) && c.items.some((it) => it.title?.trim() || it.time?.trim());
    case 'speakers':
      return Array.isArray(c.items) && c.items.some((it) => it.name?.trim());
    case 'sponsors':
      return Array.isArray(c.items) && c.items.some((it) => it.name?.trim());
    case 'venue':
      return Boolean(
        event?.venue?.name ||
          event?.venue?.address ||
          event?.venue?.mapLink ||
          event?.onlineLink ||
          c.instructions
      );
    case 'faqs':
      return Array.isArray(c.items) && c.items.some((it) => it.question?.trim() && it.answer?.trim());
    case 'contact':
      return Boolean(
        c.note ||
          c.email ||
          c.phone ||
          event?.contact?.email ||
          event?.contact?.phone ||
          event?.organizer?.email
      );
    case 'custom':
      return Boolean((c.body || '').trim() || (c.ctaLabel && c.ctaUrl));
    default:
      return false;
  }
}

function FaqAccordion({ items = [], primaryColor }) {
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-slate-900 hover:bg-slate-50"
            >
              <span>{item.question}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                style={{ color: primaryColor }}
              />
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-5 py-4 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SectionBlock({ section, event, theme, isDarkSurface, isPreview = false }) {
  const c = section.content || {};
  const btnRadius = getButtonRadius(theme.buttonStyle);
  const btnTextColor = getContrastTextColor(theme.primaryColor);
  const headingClass = isDarkSurface ? 'text-white' : 'text-slate-900';

  return (
    <section className="py-6 sm:py-8" aria-labelledby={`sec-${section.id}`}>
      <div className="mb-5 flex items-center gap-3">
        <span
          className="h-6 w-1.5 rounded-full"
          style={{ backgroundColor: theme.primaryColor }}
          aria-hidden="true"
        />
        <h2 id={`sec-${section.id}`} className={`text-xl sm:text-2xl font-bold ${headingClass}`}>
          {section.title || section.type.toUpperCase()}
        </h2>
      </div>

      {section.type === 'about' && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-slate-700 leading-relaxed whitespace-pre-line shadow-xs">
          {stripTagsForSafeText(c.body || event?.description)}
        </div>
      )}

      {section.type === 'schedule' && (
        <div className="space-y-3">
          {(c.items || []).map((item, idx) => (
            <div
              key={idx}
              className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: `${theme.primaryColor}18`,
                  color: theme.primaryColor,
                }}
              >
                <Clock className="h-3.5 w-3.5" />
                {item.time || 'TBD'}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-slate-900">{item.title}</h3>
                {item.speaker && (
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    Speaker: {item.speaker}
                  </p>
                )}
                {item.description && (
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {section.type === 'speakers' && (
        <div className={`grid gap-4 sm:grid-cols-2 ${isPreview ? '' : 'lg:grid-cols-3'}`}>
          {(c.items || []).map((sp, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col min-w-0"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {sp.photo ? (
                  <img
                    src={resolveMediaUrl(sp.photo)}
                    alt={sp.name}
                    loading="lazy"
                    className="h-14 w-14 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-base font-bold"
                    style={{
                      backgroundColor: `${theme.primaryColor}20`,
                      color: theme.primaryColor,
                    }}
                  >
                    {(sp.name || 'S').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-slate-900 truncate" title={sp.name}>{sp.name}</h3>
                  {sp.role && <p className="text-xs text-slate-600 truncate" title={sp.role}>{sp.role}</p>}
                </div>
              </div>
              {sp.bio && <p className="mt-3 text-sm text-slate-700 leading-relaxed">{sp.bio}</p>}
            </div>
          ))}
        </div>
      )}

      {section.type === 'sponsors' && (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {(c.items || []).map((sp, idx) => {
            const cardInner = (
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs hover:border-slate-300 transition-colors">
                {sp.logo ? (
                  <img
                    src={resolveMediaUrl(sp.logo)}
                    alt={sp.name}
                    className="h-12 w-12 rounded-xl object-contain bg-slate-50 p-1 border border-slate-100 shrink-0"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-bold text-slate-700">
                    {(sp.name || 'P').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{sp.name}</p>
                  {sp.tier && (
                    <span className="text-xs font-medium text-slate-500">{sp.tier}</span>
                  )}
                </div>
              </div>
            );
            return sp.link ? (
              <a key={idx} href={sp.link} target="_blank" rel="noreferrer noopener">
                {cardInner}
              </a>
            ) : (
              <div key={idx}>{cardInner}</div>
            );
          })}
        </div>
      )}

      {section.type === 'venue' && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
          {(event?.mode === 'offline' || event?.mode === 'hybrid') && (
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 shrink-0 mt-0.5" style={{ color: theme.primaryColor }} />
              <div>
                <p className="font-semibold text-slate-900">
                  {event?.venue?.name || 'Event Venue'}
                </p>
                {event?.venue?.address && (
                  <p className="mt-0.5 text-sm text-slate-600">{event.venue.address}</p>
                )}
                {event?.venue?.mapLink && c.showMap !== false && (
                  <a
                    href={event.venue.mapLink}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-flex min-h-[40px] lg:min-h-0 items-center gap-1.5 text-sm font-semibold hover:underline"
                    style={{ color: theme.primaryColor }}
                  >
                    Open in Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {(event?.mode === 'online' || event?.mode === 'hybrid') && (
            <div className="flex items-start gap-3">
              <Globe className="h-5 w-5 shrink-0 mt-0.5" style={{ color: theme.primaryColor }} />
              <div>
                <p className="font-semibold text-slate-900">Online Access</p>
                {event?.onlineLink ? (
                  <a
                    href={event.onlineLink}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-0.5 inline-flex min-h-[40px] lg:min-h-0 items-center gap-1.5 text-sm hover:underline"
                    style={{ color: theme.primaryColor }}
                  >
                    {event.onlineLink}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <p className="text-sm text-slate-600">
                    Meeting link will be shared with registered attendees.
                  </p>
                )}
              </div>
            </div>
          )}

          {c.instructions && (
            <p className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">{c.instructions}</p>
          )}
        </div>
      )}

      {section.type === 'faqs' && (
        <FaqAccordion items={c.items || []} primaryColor={theme.primaryColor} />
      )}

      {section.type === 'contact' && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-3">
          {c.note && <p className="text-sm text-slate-600">{c.note}</p>}
          <div className="flex flex-wrap gap-5 text-sm text-slate-700">
            {(c.email || event?.contact?.email || event?.organizer?.email) && (
              <a
                href={`mailto:${c.email || event?.contact?.email || event?.organizer?.email}`}
                className="inline-flex min-h-[40px] lg:min-h-0 items-center gap-2 hover:underline"
              >
                <Mail className="h-4 w-4" style={{ color: theme.primaryColor }} />
                {c.email || event?.contact?.email || event?.organizer?.email}
              </a>
            )}
            {(c.phone || event?.contact?.phone || event?.organizer?.phone) && (
              <span className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4" style={{ color: theme.primaryColor }} />
                {c.phone || event?.contact?.phone || event?.organizer?.phone}
              </span>
            )}
          </div>
        </div>
      )}

      {section.type === 'custom' && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
          {c.body && (
            <div className="text-slate-700 leading-relaxed whitespace-pre-line">
              {stripTagsForSafeText(c.body)}
            </div>
          )}
          {c.ctaLabel && c.ctaUrl && (
            <a
              href={c.ctaUrl}
              target="_blank"
              rel="noreferrer noopener"
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold ${btnRadius}`}
              style={{ backgroundColor: theme.primaryColor, color: btnTextColor }}
            >
              {c.ctaLabel}
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Single shared renderer used identically by BOTH the Landing Page Builder live preview
 * and the public /event/:slug page.
 */
export function LandingPageRenderer({
  config,
  event,
  organization,
  onRegisterClick,
  registrationSlot,
  isPreview = false,
}) {
  const theme = {
    primaryColor: config?.theme?.primaryColor || '#4F46E5',
    secondaryColor: config?.theme?.secondaryColor || '#7C3AED',
    fontFamily: config?.theme?.fontFamily || 'Inter',
    backgroundColor: config?.theme?.backgroundColor || '#F8FAFC',
    buttonStyle: config?.theme?.buttonStyle || 'rounded',
  };

  const template = config?.template || 'modern-hero';
  const hero = config?.hero || {};
  const highlights = (config?.highlights || []).filter(Boolean);
  const sections = [...(config?.sections || [])]
    .filter((s) => s.enabled !== false && (isPreview || hasSectionContent(s, event)))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const bgTextColor = getContrastTextColor(theme.backgroundColor);
  const isDarkBg = bgTextColor === '#FFFFFF';
  const primaryBtnText = getContrastTextColor(theme.primaryColor);
  const btnRadius = getButtonRadius(theme.buttonStyle);

  const heroTitle = hero.heading || event?.name || 'Untitled Event';
  const heroSub = hero.subheading || stripTagsForSafeText(event?.description || '').slice(0, 180);
  const ctaText = hero.ctaText || 'Register Now';

  const renderHero = () => {
    if (template === 'minimal-classic') {
      return (
        <header className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {organization?.logoUrl && (
                <img
                  src={resolveMediaUrl(organization.logoUrl)}
                  alt={organization.name}
                  className="h-7 w-7 rounded-lg object-cover border border-slate-200"
                />
              )}
              <span>{organization?.name || event?.organizer?.name}</span>
              {event?.category && <span>&bull; {event.category}</span>}
            </div>
            <h1 className="mt-4 text-[clamp(1.75rem,4.5vw,3rem)] font-bold tracking-tight text-slate-900 break-words">
              {heroTitle}
            </h1>
            {heroSub && (
              <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">{heroSub}</p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" style={{ color: theme.primaryColor }} />
                {formatDate(event?.date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" style={{ color: theme.primaryColor }} />
                {event?.startTime} – {event?.endTime} UTC
              </span>
              <span className="inline-flex items-center gap-1.5 capitalize">
                <MapPin className="h-4 w-4" style={{ color: theme.primaryColor }} />
                {event?.mode === 'online' ? 'Online' : event?.venue?.name || event?.mode}
              </span>
            </div>

            {event?.bannerUrl && (
              <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 aspect-[21/9]">
                <img
                  src={resolveMediaUrl(event.bannerUrl)}
                  alt={heroTitle}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="mt-7">
              <button
                type="button"
                onClick={onRegisterClick}
                className={`px-6 py-3 text-sm font-semibold shadow-sm transition-opacity hover:opacity-95 ${btnRadius}`}
                style={{ backgroundColor: theme.primaryColor, color: primaryBtnText }}
              >
                {ctaText}
              </button>
            </div>
          </div>
        </header>
      );
    }

    if (template === 'bold-gradient') {
      return (
        <header
          className="relative overflow-hidden py-16 sm:py-24 text-white"
          style={{
            background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor})`,
          }}
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center">
            {organization?.name && (
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1 text-xs font-semibold backdrop-blur-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Hosted by {organization.name}
              </span>
            )}
            <h1 className="mt-5 text-[clamp(1.85rem,4.5vw,3.35rem)] font-extrabold tracking-tight break-words">{heroTitle}</h1>
            {heroSub && (
              <p className="mx-auto mt-5 max-w-2xl text-base text-white/90 sm:text-lg">{heroSub}</p>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3 text-sm text-white/95">
              <span className="rounded-xl bg-white/15 px-3.5 py-2 backdrop-blur-xs">
                {formatDate(event?.date)} &bull; {event?.startTime}–{event?.endTime} UTC
              </span>
              <span className="rounded-xl bg-white/15 px-3.5 py-2 backdrop-blur-xs capitalize">
                {event?.mode === 'online' ? 'Online Event' : event?.venue?.name || event?.mode}
              </span>
            </div>
            <div className="mt-8">
              <button
                type="button"
                onClick={onRegisterClick}
                className={`bg-white px-7 py-3.5 text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100 ${btnRadius}`}
              >
                {ctaText}
              </button>
            </div>
          </div>
        </header>
      );
    }

    // Default: modern-hero
    return (
      <header className="relative overflow-hidden bg-slate-900 text-white">
        {event?.bannerUrl ? (
          <img
            src={resolveMediaUrl(event.bannerUrl)}
            alt={heroTitle}
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        ) : (
          <div
            className="absolute inset-0 opacity-90"
            style={{
              background: `linear-gradient(120deg, ${theme.primaryColor}DD, ${theme.secondaryColor}DD)`,
            }}
          />
        )}
        <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="flex flex-wrap items-center gap-3">
            {(event?.logoUrl || organization?.logoUrl) && (
              <img
                src={resolveMediaUrl(event?.logoUrl || organization?.logoUrl)}
                alt={organization?.name || heroTitle}
                className="h-10 w-10 rounded-xl object-cover bg-white/90 p-0.5"
              />
            )}
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              {organization?.name || event?.organizer?.name}
            </span>
            {event?.category && (
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
                {event.category}
              </span>
            )}
          </div>

          <h1 className="mt-5 max-w-3xl text-[clamp(1.75rem,4.5vw,3rem)] font-bold tracking-tight break-words">
            {heroTitle}
          </h1>
          {heroSub && (
            <p className="mt-4 max-w-2xl text-base text-white/90 sm:text-lg leading-relaxed">
              {heroSub}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4 text-sm text-white/90">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {formatDate(event?.date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              {event?.startTime} – {event?.endTime} UTC
            </span>
            <span className="inline-flex items-center gap-1.5 capitalize">
              <Users className="h-4 w-4" />
              {event?.mode}
            </span>
          </div>

          <div className="mt-7">
            <button
              type="button"
              onClick={onRegisterClick}
              className={`min-h-[44px] px-6 py-3 text-sm font-semibold shadow-lg transition-transform hover:-translate-y-0.5 ${btnRadius}`}
              style={{ backgroundColor: theme.primaryColor, color: primaryBtnText }}
            >
              {ctaText}
            </button>
          </div>
        </div>
      </header>
    );
  };

  return (
    <div
      style={{
        backgroundColor: theme.backgroundColor,
        fontFamily: `'${theme.fontFamily}', Inter, sans-serif`,
      }}
      className="min-h-full"
    >
      {renderHero()}

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {highlights.length > 0 && (
          <div className={`mb-6 grid gap-3 sm:grid-cols-2 ${isPreview ? '' : 'lg:grid-cols-3'}`}>
            {highlights.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-xs"
              >
                <Sparkles className="h-4 w-4 shrink-0" style={{ color: theme.primaryColor }} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        )}

        {sections.map((section) => (
          <SectionBlock
            key={section.id}
            section={section}
            event={event}
            theme={theme}
            isDarkSurface={isDarkBg}
            isPreview={isPreview}
          />
        ))}

        {registrationSlot && (
          <section id="register-section" className="py-10">
            {registrationSlot}
          </section>
        )}
      </main>
    </div>
  );
}
