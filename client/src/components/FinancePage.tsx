import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import { downloadCsv } from '../utils/csv';
import type {
  FinanceSummary,
  InvoiceRecord,
  InvoiceStatus,
  MembershipRole,
  PaymentMethod,
} from '../types/api';

interface FinancePageProps {
  organizationId: string;
  role: MembershipRole;
}

interface DraftLine {
  description: string;
  quantity: string;
  unitPriceDollars: string;
}

function formatMoney(cents: number, currency = 'USD'): string {
  const amount = (cents / 100).toFixed(2);
  return currency === 'USD' ? `$${amount}` : `${currency} ${amount}`;
}

export function FinancePage({ organizationId, role }: FinancePageProps) {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create invoice state
  const [invoiceNumber, setInvoiceNumber] = useState(
    () => `INV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}`
  );
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [taxDollars, setTaxDollars] = useState('0.00');
  const [dueDate, setDueDate] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { description: '', quantity: '1', unitPriceDollars: '0.00' },
  ]);

  // Payment form state
  const [payDollars, setPayDollars] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');

  const canWrite = role === 'OWNER' || role === 'ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, invoicesRes] = await Promise.all([
        api.getFinanceSummary(organizationId),
        api.listInvoices(organizationId, { status: statusFilter || undefined }),
      ]);
      setSummary(summaryRes);
      setInvoices(invoicesRes);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load finance data');
    } finally {
      setLoading(false);
    }
  }, [organizationId, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const loadInvoiceDetails = useCallback(
    async (invoiceId: string) => {
      setError(null);
      try {
        const full = await api.getInvoice(organizationId, invoiceId);
        setSelectedInvoice(full);
        const remaining = Math.max(0, full.totalCents - full.paidCents);
        setPayDollars((remaining / 100).toFixed(2));
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'Failed to load invoice');
      }
    },
    [organizationId]
  );

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function addLine() {
    setLines((prev) => [...prev, { description: '', quantity: '1', unitPriceDollars: '0.00' }]);
  }

  function removeLine(index: number) {
    setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

  const previewSubtotalCents = lines.reduce((sum, line) => {
    const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
    const price = Math.round((Number(line.unitPriceDollars) || 0) * 100);
    return sum + qty * price;
  }, 0);
  const previewTaxCents = Math.round((Number(taxDollars) || 0) * 100);
  const previewTotalCents = previewSubtotalCents + previewTaxCents;

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const normalizedNumber = invoiceNumber.trim().replace(/\s+/g, '-').toUpperCase();
      const created = await api.createInvoice(organizationId, {
        invoiceNumber: normalizedNumber,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim() || undefined,
        taxCents: previewTaxCents,
        dueDate: dueDate || undefined,
        lineItems: lines.map((l) => ({
          description: l.description.trim(),
          quantity: Math.max(1, Math.floor(Number(l.quantity) || 1)),
          unitPriceCents: Math.round((Number(l.unitPriceDollars) || 0) * 100),
        })),
      });

      setInvoiceNumber(
        `INV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}`
      );
      setCustomerName('');
      setCustomerEmail('');
      setTaxDollars('0.00');
      setDueDate('');
      setLines([{ description: '', quantity: '1', unitPriceDollars: '0.00' }]);
      setNotice(`Created draft invoice ${created.invoiceNumber}.`);
      await loadData();
      await loadInvoiceDetails(created.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create invoice');
    } finally {
      setBusy(false);
    }
  }

  async function handleSend(inv: InvoiceRecord) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.sendInvoice(organizationId, inv.id);
      setNotice(`Marked invoice ${inv.invoiceNumber} as SENT.`);
      await loadData();
      if (selectedInvoice?.id === inv.id) {
        await loadInvoiceDetails(inv.id);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to send invoice');
    } finally {
      setBusy(false);
    }
  }

  async function handleVoid(inv: InvoiceRecord) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.voidInvoice(organizationId, inv.id);
      setNotice(`Voided invoice ${inv.invoiceNumber}.`);
      await loadData();
      if (selectedInvoice?.id === inv.id) {
        await loadInvoiceDetails(inv.id);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to void invoice');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!selectedInvoice) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const amountCents = Math.round((Number(payDollars) || 0) * 100);
      const res = await api.recordPayment(organizationId, selectedInvoice.id, {
        amountCents,
        method: payMethod,
        reference: payRef.trim() || undefined,
      });
      setPayRef('');
      setNotice(
        `Recorded ${formatMoney(res.payment.amountCents)} payment -> invoice status is ${res.invoice.status}.`
      );
      await loadData();
      await loadInvoiceDetails(selectedInvoice.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to record payment');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Finance Management</h2>
          <p className="page-subtitle">
            Multi-tenant invoicing, line items, atomic payment ledger, and receivables tracking.
          </p>
        </div>
        <button className="btn" onClick={() => void loadData()}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Total Billed</div>
          <div className="stat-value">{formatMoney(summary?.totalBilledCents ?? 0)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Collected</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {formatMoney(summary?.totalCollectedCents ?? 0)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Outstanding</div>
          <div
            className="stat-value"
            style={{ color: (summary?.outstandingCents ?? 0) > 0 ? 'var(--warning)' : undefined }}
          >
            {formatMoney(summary?.outstandingCents ?? 0)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Invoices (Paid / Total)</div>
          <div className="stat-value">
            {summary?.paidCount ?? 0} / {summary?.totalInvoices ?? 0}
          </div>
        </div>
      </div>

      {canWrite && (
        <div className="card">
          <h3 className="card-title">Create Invoice</h3>
          <form className="form-grid" onSubmit={handleCreateInvoice}>
            <div className="form-row">
              <div className="field">
                <label htmlFor="fin-num">Invoice Number</label>
                <input
                  id="fin-num"
                  className="input mono"
                  required
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fin-cust">Customer Name</label>
                <input
                  id="fin-cust"
                  className="input"
                  required
                  placeholder="Acme Buyer LLC"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fin-email">Customer Email (optional)</label>
                <input
                  id="fin-email"
                  className="input"
                  type="email"
                  placeholder="billing@acme.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="fin-tax">Tax ($)</label>
                <input
                  id="fin-tax"
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={taxDollars}
                  onChange={(e) => setTaxDollars(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fin-due">Due Date (optional)</label>
                <input
                  id="fin-due"
                  className="input"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <span className="section-label" style={{ padding: 0, margin: 0 }}>
                  Line Items
                </span>
                <button type="button" className="btn btn-sm" onClick={addLine}>
                  + Add Line
                </button>
              </div>
              <div className="form-grid">
                {lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="form-row"
                    style={{
                      alignItems: 'end',
                      padding: 10,
                      borderRadius: 8,
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="field">
                      <label>Description</label>
                      <input
                        className="input"
                        required
                        placeholder="Consulting / Product SKU"
                        value={line.description}
                        onChange={(e) => updateLine(idx, { description: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Qty</label>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        required
                        value={line.quantity}
                        onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Unit Price ($)</label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={line.unitPriceDollars}
                        onChange={(e) => updateLine(idx, { unitPriceDollars: e.target.value })}
                      />
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={lines.length === 1}
                        onClick={() => removeLine(idx)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div className="muted">
                Subtotal: <strong>{formatMoney(previewSubtotalCents)}</strong> &middot; Tax:{' '}
                <strong>{formatMoney(previewTaxCents)}</strong> &middot; Total:{' '}
                <strong style={{ color: 'var(--text)' }}>{formatMoney(previewTotalCents)}</strong>
              </div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                Create Draft Invoice
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <h3 className="card-title" style={{ margin: 0 }}>
            Invoices ({invoices.length})
          </h3>
          <div className="btn-row">
            <input
              className="input search-input"
              placeholder="Search invoice # or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ width: 'auto', padding: '7px 10px' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as InvoiceStatus | '')}
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SENT">SENT</option>
              <option value="PAID">PAID</option>
              <option value="VOID">VOID</option>
            </select>
            <button
              className="btn btn-sm"
              disabled={invoices.length === 0}
              onClick={() =>
                downloadCsv(
                  'finance-invoices.csv',
                  ['Invoice #', 'Customer', 'Status', 'Currency', 'Total', 'Paid'],
                  invoices.map((inv) => [
                    inv.invoiceNumber,
                    inv.customerName,
                    inv.status,
                    inv.currency,
                    (inv.totalCents / 100).toFixed(2),
                    (inv.paidCents / 100).toFixed(2),
                  ])
                )
              }
            >
              Export CSV
            </button>
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading invoices...</p>
        ) : invoices.length === 0 ? (
          <div className="empty-state">No invoices yet. Create one above.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices
                  .filter((inv) => {
                    const q = search.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      inv.invoiceNumber.toLowerCase().includes(q) ||
                      inv.customerName.toLowerCase().includes(q)
                    );
                  })
                  .map((inv) => (
                  <tr key={inv.id}>
                    <td className="mono">{inv.invoiceNumber}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inv.customerName}</div>
                      {inv.customerEmail && (
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {inv.customerEmail}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          inv.status === 'PAID'
                            ? 'badge-success'
                            : inv.status === 'SENT'
                              ? 'badge-accent'
                              : inv.status === 'VOID'
                                ? 'badge-danger'
                                : 'badge-warning'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="mono">{formatMoney(inv.totalCents, inv.currency)}</td>
                    <td className="mono">{formatMoney(inv.paidCents, inv.currency)}</td>
                    <td>
                      <div className="btn-row">
                        <button
                          className="btn btn-sm"
                          onClick={() => void loadInvoiceDetails(inv.id)}
                        >
                          Details / Pay
                        </button>
                        {canWrite && inv.status === 'DRAFT' && (
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => void handleSend(inv)}
                          >
                            Send
                          </button>
                        )}
                        {canWrite &&
                          (inv.status === 'DRAFT' || inv.status === 'SENT') &&
                          inv.paidCents === 0 && (
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => void handleVoid(inv)}
                            >
                              Void
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedInvoice && (
        <div className="card">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="card-title" style={{ marginBottom: 2 }}>
                Invoice {selectedInvoice.invoiceNumber} — {selectedInvoice.customerName}
              </h3>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                Status: <strong>{selectedInvoice.status}</strong> &middot; Paid:{' '}
                <strong>{formatMoney(selectedInvoice.paidCents)}</strong> /{' '}
                <strong>{formatMoney(selectedInvoice.totalCents)}</strong> (Remaining:{' '}
                <strong>
                  {formatMoney(Math.max(0, selectedInvoice.totalCents - selectedInvoice.paidCents))}
                </strong>
                )
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => setSelectedInvoice(null)}>
              Close
            </button>
          </div>

          {canWrite &&
            selectedInvoice.status !== 'PAID' &&
            selectedInvoice.status !== 'VOID' && (
              <form
                className="form-row"
                onSubmit={handleRecordPayment}
                style={{
                  alignItems: 'end',
                  padding: 12,
                  borderRadius: 8,
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  marginBottom: 16,
                }}
              >
                <div className="field">
                  <label htmlFor="pay-amt">Payment Amount ($)</label>
                  <input
                    id="pay-amt"
                    className="input"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={payDollars}
                    onChange={(e) => setPayDollars(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pay-method">Method</label>
                  <select
                    id="pay-method"
                    className="select"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  >
                    <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                    <option value="CARD">CARD</option>
                    <option value="CASH">CASH</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="pay-ref">Reference</label>
                  <input
                    id="pay-ref"
                    className="input mono"
                    placeholder="TXN-98765"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                  />
                </div>
                <div>
                  <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
                    Record Payment
                  </button>
                </div>
              </form>
            )}

          <div className="grid-2">
            <div>
              <div className="section-label" style={{ padding: 0 }}>
                Line Items
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Qty</th>
                      <th>Unit</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedInvoice.lineItems ?? []).map((li) => (
                      <tr key={li.id}>
                        <td>{li.description}</td>
                        <td className="mono">{li.quantity}</td>
                        <td className="mono">{formatMoney(li.unitPriceCents)}</td>
                        <td className="mono">{formatMoney(li.lineTotalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div className="section-label" style={{ padding: 0 }}>
                Payment History
              </div>
              {!selectedInvoice.payments || selectedInvoice.payments.length === 0 ? (
                <p className="muted">No payments recorded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Method</th>
                        <th>Amount</th>
                        <th>Ref</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedInvoice.payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="muted">{new Date(pay.paidAt).toLocaleString()}</td>
                          <td className="mono">{pay.method}</td>
                          <td className="mono">{formatMoney(pay.amountCents)}</td>
                          <td className="mono">{pay.reference ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
