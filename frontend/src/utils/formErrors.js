// Turns an ApiError (VALIDATION_ERROR details) into { fieldName: message } for FormField.
export function fieldErrors(err) {
  const out = {};
  if (err && Array.isArray(err.details)) {
    for (const d of err.details) if (d.path && !out[d.path]) out[d.path] = d.message;
  }
  return out;
}
