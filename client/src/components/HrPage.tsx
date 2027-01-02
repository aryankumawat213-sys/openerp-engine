import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import { downloadCsv } from '../utils/csv';
import type {
  DepartmentRecord,
  EmployeeRecord,
  EmploymentStatus,
  HrSummary,
  LeaveRequestRecord,
  LeaveType,
  MembershipRole,
} from '../types/api';

interface HrPageProps {
  organizationId: string;
  role: MembershipRole;
}

function formatMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function HrPage({ organizationId, role }: HrPageProps) {
  const [summary, setSummary] = useState<HrSummary | null>(null);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [leaves, setLeaves] = useState<LeaveRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Department form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');

  // Employee form
  const [empCode, setEmpCode] = useState('EMP-001');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [salaryDollars, setSalaryDollars] = useState('5000');

  // Leave form
  const [leaveEmpId, setLeaveEmpId] = useState('');
  const [leaveType, setLeaveType] = useState<LeaveType>('ANNUAL');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveReason, setLeaveReason] = useState('');

  const canWrite = role === 'OWNER' || role === 'ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sum, depts, emps, lvs] = await Promise.all([
        api.getHrSummary(organizationId),
        api.listDepartments(organizationId),
        api.listEmployees(organizationId),
        api.listLeaveRequests(organizationId),
      ]);
      setSummary(sum);
      setDepartments(depts);
      setEmployees(emps);
      setLeaves(lvs);
      if (emps.length > 0 && !leaveEmpId) {
        setLeaveEmpId(emps[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load HR data');
    } finally {
      setLoading(false);
    }
  }, [organizationId, leaveEmpId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateDepartment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.createDepartment(organizationId, {
        code: deptCode.trim().replace(/\s+/g, '-').toUpperCase(),
        name: deptName.trim(),
      });
      setDeptCode('');
      setDeptName('');
      setNotice('Department created.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create department');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateEmployee(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.createEmployee(organizationId, {
        employeeCode: empCode.trim().replace(/\s+/g, '-').toUpperCase(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        title: title.trim(),
        departmentId: departmentId || undefined,
        salaryCents: Math.round((Number(salaryDollars) || 0) * 100),
      });
      setEmpCode(`EMP-${String(employees.length + 2).padStart(3, '0')}`);
      setFirstName('');
      setLastName('');
      setEmail('');
      setTitle('');
      setNotice('Employee added to directory.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create employee');
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(empId: string, status: EmploymentStatus) {
    setError(null);
    try {
      await api.updateEmployeeStatus(organizationId, empId, status);
      setNotice(`Updated employee status to ${status}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update status');
    }
  }

  async function handleCreateLeave(e: FormEvent) {
    e.preventDefault();
    if (!leaveEmpId) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.createLeaveRequest(organizationId, {
        employeeId: leaveEmpId,
        type: leaveType,
        startDate,
        endDate,
        reason: leaveReason.trim() || undefined,
      });
      setLeaveReason('');
      setNotice('Leave request submitted.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit leave request');
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewLeave(leaveId: string, decision: 'APPROVED' | 'REJECTED') {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.reviewLeaveRequest(organizationId, leaveId, { decision });
      setNotice(`Leave request ${decision.toLowerCase()}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to review leave request');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">HR Management</h2>
          <p className="page-subtitle">
            Departments, employee directory, payroll summary, and leave approvals.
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
          <div className="stat-label">Departments</div>
          <div className="stat-value">{summary?.totalDepartments ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Employees</div>
          <div className="stat-value">
            {summary?.activeEmployees ?? 0} / {summary?.totalEmployees ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Leaves</div>
          <div
            className="stat-value"
            style={{ color: (summary?.pendingLeaves ?? 0) > 0 ? 'var(--warning)' : undefined }}
          >
            {summary?.pendingLeaves ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Payroll</div>
          <div className="stat-value">{formatMoney(summary?.totalPayrollCents ?? 0)}</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Departments ({departments.length})</h3>
          {canWrite && (
            <form className="form-row" onSubmit={handleCreateDepartment} style={{ marginBottom: 14, alignItems: 'end' }}>
              <div className="field">
                <label htmlFor="dept-code">Code</label>
                <input
                  id="dept-code"
                  className="input mono"
                  required
                  placeholder="OPS"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="dept-name">Name</label>
                <input
                  id="dept-name"
                  className="input"
                  required
                  placeholder="Operations"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                />
              </div>
              <div>
                <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
                  Add
                </button>
              </div>
            </form>
          )}

          {departments.length === 0 ? (
            <p className="muted">No departments yet.</p>
          ) : (
            <div className="form-grid">
              {departments.map((dept) => (
                <div
                  key={dept.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <strong>{dept.name}</strong> <span className="muted mono">({dept.code})</span>
                  </div>
                  {canWrite && (
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={async () => {
                        await api.deleteDepartment(organizationId, dept.id);
                        await loadData();
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Submit Leave Request</h3>
          {employees.length === 0 ? (
            <p className="muted">Add an employee first to submit leave requests.</p>
          ) : (
            <form className="form-grid" onSubmit={handleCreateLeave}>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="lv-emp">Employee</label>
                  <select
                    id="lv-emp"
                    className="select"
                    required
                    value={leaveEmpId}
                    onChange={(e) => setLeaveEmpId(e.target.value)}
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="lv-type">Type</label>
                  <select
                    id="lv-type"
                    className="select"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  >
                    <option value="ANNUAL">ANNUAL</option>
                    <option value="SICK">SICK</option>
                    <option value="UNPAID">UNPAID</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="lv-start">Start Date</label>
                  <input
                    id="lv-start"
                    className="input"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="lv-end">End Date</label>
                  <input
                    id="lv-end"
                    className="input"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="lv-reason">Reason (optional)</label>
                <input
                  id="lv-reason"
                  className="input"
                  placeholder="Family vacation"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                />
              </div>
              <div>
                <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
                  Submit Request
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {canWrite && (
        <div className="card">
          <h3 className="card-title">Add Employee</h3>
          <form className="form-grid" onSubmit={handleCreateEmployee}>
            <div className="form-row">
              <div className="field">
                <label htmlFor="emp-code">Employee Code</label>
                <input
                  id="emp-code"
                  className="input mono"
                  required
                  value={empCode}
                  onChange={(e) => setEmpCode(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="emp-fn">First Name</label>
                <input
                  id="emp-fn"
                  className="input"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="emp-ln">Last Name</label>
                <input
                  id="emp-ln"
                  className="input"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="emp-email">Email</label>
                <input
                  id="emp-email"
                  className="input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="emp-title">Job Title</label>
                <input
                  id="emp-title"
                  className="input"
                  required
                  placeholder="Operations Manager"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="emp-dept">Department</label>
                <select
                  id="emp-dept"
                  className="select"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
                  <option value="">None</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="emp-sal">Salary ($)</label>
                <input
                  id="emp-sal"
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={salaryDollars}
                  onChange={(e) => setSalaryDollars(e.target.value)}
                />
              </div>
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                Add Employee
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <h3 className="card-title" style={{ margin: 0 }}>
            Employee Directory ({employees.length})
          </h3>
          <div className="btn-row">
            <input
              className="input search-input"
              placeholder="Search name, code, title..."
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
            />
            <button
              className="btn btn-sm"
              disabled={employees.length === 0}
              onClick={() =>
                downloadCsv(
                  'hr-employees.csv',
                  ['Code', 'First Name', 'Last Name', 'Email', 'Title', 'Department', 'Status', 'Salary ($)'],
                  employees.map((e) => [
                    e.employeeCode,
                    e.firstName,
                    e.lastName,
                    e.email,
                    e.title,
                    e.department?.name ?? '',
                    e.status,
                    (e.salaryCents / 100).toFixed(2),
                  ])
                )
              }
            >
              Export CSV
            </button>
          </div>
        </div>
        {loading ? (
          <p className="muted">Loading employees...</p>
        ) : employees.length === 0 ? (
          <div className="empty-state">No employees yet. Add one above.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Employee</th>
                  <th>Title / Dept</th>
                  <th>Status</th>
                  <th>Salary</th>
                  {canWrite && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {employees
                  .filter((emp) => {
                    const q = empSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      emp.employeeCode.toLowerCase().includes(q) ||
                      `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(q) ||
                      emp.title.toLowerCase().includes(q) ||
                      emp.email.toLowerCase().includes(q)
                    );
                  })
                  .map((emp) => (
                  <tr key={emp.id}>
                    <td className="mono">{emp.employeeCode}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {emp.firstName} {emp.lastName}
                      </div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {emp.email}
                      </div>
                    </td>
                    <td>
                      <div>{emp.title}</div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {emp.department ? emp.department.name : 'Unassigned'}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          emp.status === 'ACTIVE'
                            ? 'badge-success'
                            : emp.status === 'ON_LEAVE'
                              ? 'badge-warning'
                              : 'badge-danger'
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    <td className="mono">{formatMoney(emp.salaryCents)}</td>
                    {canWrite && (
                      <td>
                        <div className="btn-row">
                          <select
                            className="select"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                            value={emp.status}
                            onChange={(e) =>
                              void handleStatusChange(emp.id, e.target.value as EmploymentStatus)
                            }
                          >
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="ON_LEAVE">ON_LEAVE</option>
                            <option value="TERMINATED">TERMINATED</option>
                          </select>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={async () => {
                              await api.deleteEmployee(organizationId, emp.id);
                              await loadData();
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="card-title">Leave Requests ({leaves.length})</h3>
        {leaves.length === 0 ? (
          <div className="empty-state">No leave requests submitted yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Status</th>
                  <th>Reason</th>
                  {canWrite && <th>Review</th>}
                </tr>
              </thead>
              <tbody>
                {leaves.map((lv) => (
                  <tr key={lv.id}>
                    <td>
                      {lv.employee
                        ? `${lv.employee.firstName} ${lv.employee.lastName}`
                        : lv.employeeId}
                    </td>
                    <td>
                      <span className="badge mono">{lv.type}</span>
                    </td>
                    <td className="mono">
                      {lv.startDate.slice(0, 10)} &rarr; {lv.endDate.slice(0, 10)} ({lv.days}d)
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          lv.status === 'APPROVED'
                            ? 'badge-success'
                            : lv.status === 'REJECTED'
                              ? 'badge-danger'
                              : 'badge-warning'
                        }`}
                      >
                        {lv.status}
                      </span>
                    </td>
                    <td>{lv.reason ?? '—'}</td>
                    {canWrite && (
                      <td>
                        {lv.status === 'PENDING' ? (
                          <div className="btn-row">
                            <button
                              className="btn btn-primary btn-sm"
                              disabled={busy}
                              onClick={() => void handleReviewLeave(lv.id, 'APPROVED')}
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => void handleReviewLeave(lv.id, 'REJECTED')}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="muted">Reviewed</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
