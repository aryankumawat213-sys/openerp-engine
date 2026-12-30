#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5d996e8d074ac99fd3ce9a5e9e8a6a211a32a644863abd55aa7945ebffa2aa99/contract';
import endContract from '../../snapshots/5d996e8d074ac99fd3ce9a5e9e8a6a211a32a644863abd55aa7945ebffa2aa99/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/cf02b060861e00a51234973f412763702537a3218c10f97ad1e6dc0dc9be18d5/contract';
import startContract from '../../snapshots/cf02b060861e00a51234973f412763702537a3218c10f97ad1e6dc0dc9be18d5/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('passwordHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
