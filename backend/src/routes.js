const { Router } = require('express');
const authRoutes = require('./modules/auth/auth.routes');
const meRoutes = require('./modules/auth/me.routes');
const adminUsersRoutes = require('./modules/admin/adminUsers.routes');
const systemRoutes = require('./modules/system/system.routes');

// All versioned API routes are mounted here under /api/v1.
// Later phases add: academic, registration, ... (Blueprint I.3).
const api = Router();
api.use('/auth', authRoutes);
api.use('/me', meRoutes);
api.use('/admin', adminUsersRoutes);
api.use('/system', systemRoutes);

module.exports = api;
