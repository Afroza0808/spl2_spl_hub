const { validationError } = require('../shared/errors');

// validate({ body, query, params }) with zod schemas.
// Parsed (coerced, defaulted) values are placed on req.validated.{body,query,params}.
function validate(schemas = {}) {
  return (req, _res, next) => {
    const issues = [];
    const validated = {};

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            in: part,
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (issues.length > 0) return next(validationError(issues));
    req.validated = { ...(req.validated || {}), ...validated };
    return next();
  };
}

module.exports = validate;
