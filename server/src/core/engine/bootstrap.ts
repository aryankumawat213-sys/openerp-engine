import { auditLogModule } from '../../modules/audit-logs/audit-log.module.js';
import { erpEngine } from './engine.js';

let isBootstrapped = false;

export function bootstrapEngine(): void {
  if (isBootstrapped) {
    return;
  }

  erpEngine.registerModule(auditLogModule);

  isBootstrapped = true;
}
