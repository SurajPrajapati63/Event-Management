import { nanoid } from 'nanoid';
import { Event } from '../models/Event.js';
import { RESERVED_SLUGS } from '../utils/constants.js';

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyText(input) {
  let slug = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (!slug || slug.length < 3) {
    slug = slug ? `${slug}-event` : `event-${nanoid(4).toLowerCase()}`;
  }

  if (slug.length > 52) {
    slug = slug.slice(0, 52).replace(/-+$/g, '');
  }

  if (RESERVED_SLUGS.has(slug)) {
    slug = `${slug}-event`;
  }

  return slug;
}

export async function generateUniqueSlug(name, excludeEventId = null) {
  const base = slugifyText(name);
  let candidate = base;
  let counter = 2;

  while (counter <= 25) {
    const query = { slug: candidate };
    if (excludeEventId) {
      query._id = { $ne: excludeEventId };
    }
    const exists = await Event.exists(query);
    if (!exists) {
      return candidate;
    }
    candidate = `${base.slice(0, 52)}-${counter}`;
    counter += 1;
  }

  return `${base.slice(0, 48)}-${nanoid(6).toLowerCase()}`;
}
