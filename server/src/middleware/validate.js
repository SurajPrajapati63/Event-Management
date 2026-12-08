import { ZodError } from 'zod';

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * Parsed values replace the raw request objects so defaults, trims, and coercion apply cleanly.
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (body) {
        req.body = body.parse(req.body);
      }
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(err);
      }
      return next(err);
    }
  };
}
