import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import type { MembershipRecord, MembershipRole, PublicUser } from '../types/api';

interface MembersPageProps {
  organizationId: string;
  currentRole: MembershipRole;
}

export function MembersPage({ organizationId, currentRole }: MembersPageProps) {
  const [members, setMembers] = useState<MembershipRecord[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [newRole, setNewRole] = useState<MembershipRole>('MEMBER');
  const [submitting, setSubmitting] = useState(false);

  const canManage = currentRole === 'OWNER' || currentRole === 'ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [memberList, userList] = await Promise.all([
        api.listMembers(organizationId),
        api.listUsers(),
      ]);
      setMembers(memberList);
      setUsers(userList);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const memberIds = new Set(members.map((m) => m.userId));
  const availableUsers = users.filter((u) => !memberIds.has(u.id));

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await api.addMember(organizationId, { userId: selectedUserId, role: newRole });
      setSelectedUserId('');
      setNewRole('MEMBER');
      setNotice('Member added to organization.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to add member');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId: string, role: MembershipRole) {
    setError(null);
    setNotice(null);
    try {
      await api.updateMemberRole(organizationId, userId, role);
      setNotice('Member role updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update role');
    }
  }

  async function handleRemove(userId: string) {
    setError(null);
    setNotice(null);
    try {
      await api.removeMember(organizationId, userId);
      setNotice('Member removed.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to remove member');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Members & Roles</h2>
          <p className="page-subtitle">Manage multi-tenant RBAC access for this organization.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {canManage && (
        <div className="card">
          <h3 className="card-title">Add Member</h3>
          {availableUsers.length === 0 ? (
            <p className="muted">All registered users are already members of this organization.</p>
          ) : (
            <form className="form-row" onSubmit={handleAddMember} style={{ alignItems: 'end' }}>
              <div className="field">
                <label htmlFor="member-user">User</label>
                <select
                  id="member-user"
                  className="select"
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                >
                  <option value="">Select a user...</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name ? `${u.name} (${u.email})` : u.email}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="member-role">Role</label>
                <select
                  id="member-role"
                  className="select"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as MembershipRole)}
                >
                  <option value="MEMBER">MEMBER</option>
                  <option value="ADMIN">ADMIN</option>
                  {currentRole === 'OWNER' && <option value="OWNER">OWNER</option>}
                </select>
              </div>
              <div>
                <button className="btn btn-primary" type="submit" disabled={submitting}>
                  Add Member
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="card">
        <h3 className="card-title">Organization Members ({members.length})</h3>
        {loading ? (
          <p className="muted">Loading members...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Joined</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const user = userMap.get(member.userId);
                  return (
                    <tr key={member.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {user?.name ?? user?.email ?? member.userId}
                        </div>
                        {user?.name && (
                          <div className="muted" style={{ fontSize: '0.8rem' }}>
                            {user.email}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            member.role === 'OWNER'
                              ? 'badge-accent'
                              : member.role === 'ADMIN'
                                ? 'badge-success'
                                : ''
                          }`}
                        >
                          {member.role}
                        </span>
                      </td>
                      <td className="muted">{new Date(member.createdAt).toLocaleDateString()}</td>
                      {canManage && (
                        <td>
                          <div className="btn-row">
                            <select
                              className="select"
                              style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                              value={member.role}
                              onChange={(e) =>
                                void handleRoleChange(
                                  member.userId,
                                  e.target.value as MembershipRole
                                )
                              }
                            >
                              <option value="MEMBER">MEMBER</option>
                              <option value="ADMIN">ADMIN</option>
                              {currentRole === 'OWNER' && <option value="OWNER">OWNER</option>}
                            </select>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => void handleRemove(member.userId)}
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
