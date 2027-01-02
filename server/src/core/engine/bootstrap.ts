import { auditLogModule } from '../../modules/audit-logs/audit-log.module.js';
import { financeModule } from '../../modules/finance/finance.module.js';
import { hrModule } from '../../modules/hr/hr.module.js';
import { inventoryModule } from '../../modules/inventory/inventory.module.js';
import { rulesModule } from '../../modules/rules/rule.module.js';
import { workflowModule } from '../../modules/workflows/workflow.module.js';
import { erpEngine } from './engine.js';

let isBootstrapped = false;

export function bootstrapEngine(): void {
  if (isBootstrapped) {
    return;
  }

  erpEngine.registerModule(auditLogModule);
  erpEngine.registerModule(inventoryModule);
  erpEngine.registerModule(workflowModule);
  erpEngine.registerModule(rulesModule);
  erpEngine.registerModule(financeModule);
  erpEngine.registerModule(hrModule);

  isBootstrapped = true;
}
