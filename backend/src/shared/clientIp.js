// req.ip honours "trust proxy" (enabled in production), so this is safe behind Render.
module.exports = (req) => (req.ip || '').slice(0, 64) || null;
