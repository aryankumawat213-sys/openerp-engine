import app from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.PORT, () => {
  console.log(`OpenERP Engine API running on port ${env.PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

export default server;