import { badRequest } from '../errors.js';

/** Validates a source of the request ('body' | 'query' | 'params') against a zod schema; replaces it with parsed data. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(badRequest('Invalid request', details));
  }
  req.valid = { ...req.valid, [source]: result.data };
  return next();
};
