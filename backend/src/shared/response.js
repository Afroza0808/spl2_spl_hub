// Success envelope: { data, meta? }  (Blueprint I.3 API conventions)
function ok(res, data, meta, statusCode = 200) {
  const body = { data };
  if (meta !== undefined) body.meta = meta;
  return res.status(statusCode).json(body);
}

const created = (res, data, meta) => ok(res, data, meta, 201);

module.exports = { ok, created };
