import { ApiError } from '../utils/ApiError.js';

/**
 * Validates and coerces part of the request against a zod schema.
 * The parsed (cleaned) value replaces the original, so controllers only ever
 * see whitelisted, correctly typed fields.
 *
 * @param {import('zod').ZodType} schema
 * @param {'body' | 'query' | 'params'} source
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || source,
        message: i.message,
      }));
      throw ApiError.badRequest('Validation failed', details);
    }
    // Express 5 makes req.query a getter, so store validated values separately.
    req.valid = { ...(req.valid ?? {}), [source]: result.data };
    next();
  };
}
