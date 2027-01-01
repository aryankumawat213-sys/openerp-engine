import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRoutes from './core/routes/health.routes.js';
import engineRoutes from './core/routes/engine.routes.js';
import { bootstrapEngine } from './core/engine/bootstrap.js';
import { erpEngine } from './core/engine/engine.js';
import { errorHandler } from './core/middleware/error.middleware.js';
import { notFoundHandler } from './core/middleware/not-found.middleware.js';
import authRoutes from './modules/auth/auth.routes.js';
import organizationRoutes from './modules/organizations/organization.routes.js';
import userRoutes from './modules/users/user.routes.js';
import membershipRoutes from './modules/memberships/membership.routes.js';
import moduleRoutes from './modules/module-registry/module.routes.js';
import organizationModuleRoutes from './modules/module-registry/organization-module.routes.js';

bootstrapEngine();

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/v1', healthRoutes);
app.use('/api/v1/engine', engineRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/organizations', organizationRoutes);
app.use('/api/v1/organizations/:organizationId/members', membershipRoutes);
app.use('/api/v1/organizations/:organizationId/modules', organizationModuleRoutes);
app.use('/api/v1/modules', moduleRoutes);
app.use('/api/v1/users', userRoutes);

erpEngine.mountRoutes(app, '/api/v1');

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
