import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import { downloadCsv } from '../utils/csv';
import type {
  InventoryItem,
  InventorySummary,
  MembershipRole,
  StockMovement,
  StockMovementType,
} from '../types/api';

interface InventoryPageProps {
  organizationId: string;
  role: MembershipRole;
}

function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function InventoryPage({ organizationId, role }: InventoryPageProps) {
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create item state
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [unitPriceDollars, setUnitPriceDollars] = useState('0.00');
  const [submitting, setSubmitting] = useState(false);

  // Active item for movement & ledger
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [moveType, setMoveType] = useState<StockMovementType>('IN');
  const [moveQty, setMoveQty] = useState('1');
  const [moveReason, setMoveReason] = useState('');
  const [moveRef, setMoveRef] = useState('');

  const canWrite = role === 'OWNER' || role === 'ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, itemsRes] = await Promise.all([
        api.getInventorySummary(organizationId),
        api.listInventoryItems(organizationId, { lowStock: lowStockOnly }),
      ]);
      setSummary(summaryRes);
      setItems(itemsRes);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [organizationId, lowStockOnly]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const loadMovements = useCallback(
    async (item: InventoryItem) => {
      setSelectedItem(item);
      setLoadingMovements(true);
      try {
        const list = await api.listStockMovements(organizationId, item.id);
        setMovements(list);
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'Failed to load stock ledger');
      } finally {
        setLoadingMovements(false);
      }
    },
    [organizationId]
  );

  async function handleCreateItem(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const normalizedSku = sku.trim().replace(/\s+/g, '-').toUpperCase();
      const unitPriceCents = Math.round((Number(unitPriceDollars) || 0) * 100);
      await api.createInventoryItem(organizationId, {
        sku: normalizedSku,
        name: name.trim(),
        unit: unit.trim() || 'unit',
        quantity: Number(quantity) || 0,
        reorderLevel: Number(reorderLevel) || 0,
        unitPriceCents,
      });
      setSku('');
      setName('');
      setQuantity('0');
      setNotice('Inventory item created.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create item');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordMovement(e: FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await api.recordStockMovement(organizationId, selectedItem.id, {
        type: moveType,
        quantity: Number(moveQty),
        reason: moveReason.trim() || undefined,
        reference: moveRef.trim() || undefined,
      });
      setMoveQty('1');
      setMoveReason('');
      setMoveRef('');
      setNotice(
        `Recorded ${result.movement.type} (${result.movement.quantityDelta > 0 ? '+' : ''}${result.movement.quantityDelta}) -> new balance ${result.item.quantity}.`
      );
      await loadData();
      await loadMovements(result.item);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to record movement');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteItem(item: InventoryItem) {
    setError(null);
    setNotice(null);
    try {
      await api.deleteInventoryItem(organizationId, item.id);
      if (selectedItem?.id === item.id) {
        setSelectedItem(null);
        setMovements([]);
      }
      setNotice(`Deleted ${item.sku}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to delete item');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Inventory Management</h2>
          <p className="page-subtitle">
            Multi-tenant SKU catalog, atomic stock ledger, and low-stock monitoring.
          </p>
        </div>
        <button className="btn" onClick={() => setLowStockOnly((prev) => !prev)}>
          {lowStockOnly ? 'Showing: Low Stock Only' : 'Filter: Low Stock Only'}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Total SKUs</div>
          <div className="stat-value">{summary?.totalItems ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Units on Hand</div>
          <div className="stat-value">{summary?.totalUnits ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Inventory Value</div>
          <div className="stat-value">{formatMoney(summary?.totalValueCents ?? 0)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Low Stock Alerts</div>
          <div
            className="stat-value"
            style={{ color: (summary?.lowStockCount ?? 0) > 0 ? 'var(--warning)' : undefined }}
          >
            {summary?.lowStockCount ?? 0}
          </div>
        </div>
      </div>

      {canWrite && (
        <div className="card">
          <h3 className="card-title">Add Inventory Item</h3>
          <form className="form-grid" onSubmit={handleCreateItem}>
            <div className="form-row">
              <div className="field">
                <label htmlFor="inv-sku">SKU</label>
                <input
                  id="inv-sku"
                  className="input"
                  required
                  placeholder="WIDGET-01"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="inv-name">Item Name</label>
                <input
                  id="inv-name"
                  className="input"
                  required
                  placeholder="Precision Widget"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="inv-unit">Unit</label>
                <input
                  id="inv-unit"
                  className="input"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="inv-qty">Initial Qty</label>
                <input
                  id="inv-qty"
                  className="input"
                  type="number"
                  min={0}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="inv-reorder">Reorder Level</label>
                <input
                  id="inv-reorder"
                  className="input"
                  type="number"
                  min={0}
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="inv-price">Unit Price ($)</label>
                <input
                  id="inv-price"
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={unitPriceDollars}
                  onChange={(e) => setUnitPriceDollars(e.target.value)}
                />
              </div>
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                Create Item
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <h3 className="card-title" style={{ margin: 0 }}>
            Inventory Items ({items.length})
          </h3>
          <div className="btn-row">
            <input
              className="input search-input"
              placeholder="Search SKU or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              className="btn btn-sm"
              disabled={items.length === 0}
              onClick={() =>
                downloadCsv(
                  'inventory-items.csv',
                  ['SKU', 'Name', 'Quantity', 'Unit', 'Reorder Level', 'Unit Price ($)'],
                  items.map((i) => [
                    i.sku,
                    i.name,
                    i.quantity,
                    i.unit,
                    i.reorderLevel,
                    (i.unitPriceCents / 100).toFixed(2),
                  ])
                )
              }
            >
              Export CSV
            </button>
          </div>
        </div>
        {loading ? (
          <p className="muted">Loading inventory...</p>
        ) : items.length === 0 ? (
          <div className="empty-state">
            {lowStockOnly ? 'No low-stock items.' : 'No inventory items yet. Add one above.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Name</th>
                  <th>On Hand</th>
                  <th>Reorder At</th>
                  <th>Unit Price</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items
                  .filter((item) => {
                    const q = search.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      item.sku.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)
                    );
                  })
                  .map((item) => {
                  const isLow = item.quantity <= item.reorderLevel;
                  return (
                    <tr key={item.id}>
                      <td className="mono">{item.sku}</td>
                      <td>{item.name}</td>
                      <td>
                        <strong>{item.quantity}</strong> <span className="muted">{item.unit}</span>{' '}
                        {isLow && <span className="badge badge-warning">Low</span>}
                      </td>
                      <td>{item.reorderLevel}</td>
                      <td>{formatMoney(item.unitPriceCents)}</td>
                      <td>
                        <div className="btn-row">
                          <button
                            className="btn btn-sm"
                            onClick={() => void loadMovements(item)}
                          >
                            Stock / Ledger
                          </button>
                          {canWrite && (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => void handleDeleteItem(item)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedItem && (
        <div className="card">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="card-title" style={{ marginBottom: 2 }}>
                Stock Ledger: {selectedItem.name} ({selectedItem.sku})
              </h3>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                Current balance: <strong>{selectedItem.quantity}</strong> {selectedItem.unit}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => setSelectedItem(null)}>
              Close
            </button>
          </div>

          {canWrite && (
            <form
              className="form-grid"
              onSubmit={handleRecordMovement}
              style={{
                padding: 14,
                borderRadius: 8,
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                marginBottom: 16,
              }}
            >
              <div className="form-row">
                <div className="field">
                  <label htmlFor="mv-type">Movement Type</label>
                  <select
                    id="mv-type"
                    className="select"
                    value={moveType}
                    onChange={(e) => setMoveType(e.target.value as StockMovementType)}
                  >
                    <option value="IN">IN (Receive Stock)</option>
                    <option value="OUT">OUT (Issue Stock)</option>
                    <option value="ADJUSTMENT">ADJUSTMENT (Signed Delta)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="mv-qty">Quantity</label>
                  <input
                    id="mv-qty"
                    className="input"
                    type="number"
                    required
                    value={moveQty}
                    onChange={(e) => setMoveQty(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="mv-ref">Reference</label>
                  <input
                    id="mv-ref"
                    className="input"
                    placeholder="PO-1042"
                    value={moveRef}
                    onChange={(e) => setMoveRef(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="mv-reason">Reason</label>
                  <input
                    id="mv-reason"
                    className="input"
                    placeholder="Supplier delivery"
                    value={moveReason}
                    onChange={(e) => setMoveReason(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <button className="btn btn-primary btn-sm" type="submit" disabled={submitting}>
                  Record Movement
                </button>
              </div>
            </form>
          )}

          {loadingMovements ? (
            <p className="muted">Loading movements...</p>
          ) : movements.length === 0 ? (
            <p className="muted">No stock movements recorded for this item yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Type</th>
                    <th>Delta</th>
                    <th>Balance After</th>
                    <th>Reference</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((mv) => (
                    <tr key={mv.id}>
                      <td className="muted">{new Date(mv.createdAt).toLocaleString()}</td>
                      <td>
                        <span
                          className={`badge ${
                            mv.type === 'IN'
                              ? 'badge-success'
                              : mv.type === 'OUT'
                                ? 'badge-danger'
                                : 'badge-warning'
                          }`}
                        >
                          {mv.type}
                        </span>
                      </td>
                      <td className="mono">
                        {mv.quantityDelta > 0 ? `+${mv.quantityDelta}` : mv.quantityDelta}
                      </td>
                      <td className="mono">{mv.quantityAfter}</td>
                      <td className="mono">{mv.reference ?? '—'}</td>
                      <td>{mv.reason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
