import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRoutes from './core/routes/health.routes.js';
import { errorHandler } from './core/middleware/error.middleware.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/v1', healthRoutes);

app.use(errorHandler);
export default app;