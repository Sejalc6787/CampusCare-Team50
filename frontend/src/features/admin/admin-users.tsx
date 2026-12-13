'use client';

import { useCallback, useEffect, useState } from 'react';
import { Compass, Pencil, Plus, RefreshCw, Search } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { roleLabel } from '@/lib/format';
import { adminService } from '@/services/admin.service';
import { formatApiError } from '@/services/api';
import { USER_ROLES, type AdminDepartment, type AdminUser, type UserRole } from '@/types';

export function AdminUsers() {
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create user dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newFirst, setNewFirst] = useState('');
  const [newLast, setNewLast] = useState('');
  const [newRole, setNewRole] = useState<'COORDINATOR' | 'DEPARTMENT_STAFF'>('DEPARTMENT_STAFF');
  const [newPassword, setNewPassword] = useState('');
  const [newDeptIds, setNewDeptIds] = useState<string[]>([]);

  // Edit user dialog
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editFirst, setEditFirst] = useState('');
  const [editLast, setEditLast] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('STUDENT');
  const [editActive, setEditActive] = useState(true);
  const [editReason, setEditReason] = useState('');

  // Coordinator Scope dialog
  const [scopeUser, setScopeUser] = useState<AdminUser | null>(null);
  const [scopeType, setScopeType] = useState<'UNIVERSITY' | 'DEPARTMENT'>('UNIVERSITY');
  const [scopeDeptIds, setScopeDeptIds] = useState<string[]>([]);

  useEffect(() => {
    setQuery(debouncedSearch.trim());
    setPage(1);
  }, [debouncedSearch]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [depts, userRes] = await Promise.all([
        adminService.listDepartments(),
        adminService.listUsers({
          page,
          limit: 20,
          q: query || undefined,
          role: roleFilter || undefined,
          active: activeFilter === '' ? undefined : activeFilter === 'true',
          departmentId: departmentFilter || undefined,
        }),
      ]);
      setDepartments(depts);
      setUsers(userRes.items);
      setTotal(userRes.total);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, query, roleFilter, activeFilter, departmentFilter]);

  const deptNameById = new Map(departments.map((d) => [d.id, d.name]));
  const hasFilters = Boolean(query || roleFilter || activeFilter || departmentFilter);
  const clearFilters = () => {
    setSearchInput('');
    setQuery('');
    setRoleFilter('');
    setActiveFilter('');
    setDepartmentFilter('');
    setPage(1);
  };

  useEffect(() => {
    void load();
  }, [load]);

  const toggleInArray = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  return (
    <AppShell
      title="Users & Coordinator Scopes"
      subtitle="Provision staff/coordinators, adjust roles, deactivate accounts, and configure coordinator scopes"
      actions={
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setNewEmail('');
            setNewFirst('');
            setNewLast('');
            setNewRole('DEPARTMENT_STAFF');
            setNewPassword('');
            setNewDeptIds([]);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Staff / Coordinator
        </Button>
      }
    >
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <Card>
          <CardHeader>
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(searchInput.trim());
                setPage(1);
              }}
            >
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email…"
                  className="pl-8"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>

              <Select
                aria-label="Filter by role"
                className="w-44"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as UserRole | '');
                  setPage(1);
                }}
              >
                <option value="">All roles</option>
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter by account status"
                className="w-36"
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value as '' | 'true' | 'false');
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="true">Active</option>
                <option value="false">Disabled</option>
              </Select>

              <Select
                aria-label="Filter by department"
                className="w-44"
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>

              <Button type="submit" size="sm" variant="secondary">
                Search
              </Button>
              {hasFilters && (
                <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                  Clear
                </Button>
              )}
              <Button type="button" size="icon" variant="outline" onClick={() => void load()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </form>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <TableSkeleton rows={6} columns={5} />
            ) : users.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No users found" description="Try clearing your search filters." />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Departments / Scope</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <p className="font-medium text-foreground">
                            {u.firstName} {u.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{roleLabel(u.role)}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {u.role === 'DEPARTMENT_STAFF' && u.memberships && u.memberships.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {u.memberships.map((m) => (
                                <Badge key={m.departmentId} variant="outline" className="text-[11px]">
                                  {m.department.name}
                                </Badge>
                              ))}
                            </div>
                          ) : u.role === 'COORDINATOR' && u.coordinatorScopes ? (
                            u.coordinatorScopes.some((s) => s.scopeType === 'UNIVERSITY') ? (
                              <Badge variant="outline">University-wide</Badge>
                            ) : u.coordinatorScopes.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {u.coordinatorScopes.map((s) => (
                                  <Badge key={s.id} variant="outline" className="text-[11px]">
                                    {(s.departmentId && deptNameById.get(s.departmentId)) || 'Department'}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span>No scope assigned</span>
                            )
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.isActive ? 'default' : 'destructive'}>
                            {u.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {u.role === 'COORDINATOR' && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  const isUni = u.coordinatorScopes?.some(
                                    (s) => s.scopeType === 'UNIVERSITY',
                                  );
                                  setScopeUser(u);
                                  setScopeType(isUni || !u.coordinatorScopes?.length ? 'UNIVERSITY' : 'DEPARTMENT');
                                  setScopeDeptIds(
                                    u.coordinatorScopes
                                      ?.map((s) => s.departmentId)
                                      .filter((x): x is string => Boolean(x)) ?? [],
                                  );
                                }}
                              >
                                <Compass className="h-3.5 w-3.5" />
                                Scope
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditUser(u);
                                setEditFirst(u.firstName);
                                setEditLast(u.lastName);
                                setEditRole(u.role);
                                setEditActive(u.isActive);
                                setEditReason('');
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination page={page} limit={20} total={total} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>

        {/* Create User Dialog */}
        <Dialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Create Staff or Coordinator Account"
          description="Students self-register via the student portal; Super Admin accounts cannot be created here."
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(null);
              setSuccess(null);
              try {
                await adminService.createUser({
                  email: newEmail.trim(),
                  firstName: newFirst.trim(),
                  lastName: newLast.trim(),
                  role: newRole,
                  password: newPassword,
                  ...(newRole === 'DEPARTMENT_STAFF' && newDeptIds.length > 0
                    ? { departmentIds: newDeptIds }
                    : {}),
                });
                setSuccess(`Created ${roleLabel(newRole)} account for ${newEmail.trim()}.`);
                setCreateOpen(false);
                await load();
              } catch (err) {
                setError(formatApiError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>First Name *</Label>
                <Input required value={newFirst} onChange={(e) => setNewFirst(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Last Name *</Label>
                <Input required value={newLast} onChange={(e) => setNewLast(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Role *</Label>
              <Select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'COORDINATOR' | 'DEPARTMENT_STAFF')}
              >
                <option value="DEPARTMENT_STAFF">Department Staff</option>
                <option value="COORDINATOR">Coordinator</option>
              </Select>
            </div>

            {newRole === 'DEPARTMENT_STAFF' && (
              <div className="space-y-2">
                <Label>Assign Departments</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {departments
                    .filter((d) => d.isActive)
                    .map((d) => (
                      <label
                        key={d.id}
                        className="flex cursor-pointer items-center gap-2 rounded border px-2.5 py-2 text-xs"
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary"
                          checked={newDeptIds.includes(d.id)}
                          onChange={() => setNewDeptIds((prev) => toggleInArray(prev, d.id))}
                        />
                        <span>{d.name}</span>
                      </label>
                    ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Temporary Password * (min 10 chars, letter + digit)</Label>
              <Input
                type="password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Creating…' : 'Create User'}
              </Button>
            </div>
          </form>
        </Dialog>

        {/* Edit User Dialog */}
        <Dialog
          open={Boolean(editUser)}
          onClose={() => setEditUser(null)}
          title={editUser ? `Edit ${editUser.firstName} ${editUser.lastName}` : 'Edit User'}
        >
          {editUser && (
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  await adminService.updateUser(editUser.id, {
                    firstName: editFirst.trim(),
                    lastName: editLast.trim(),
                    role: editRole,
                    is_active: editActive,
                    ...(editReason.trim() ? { reason: editReason.trim() } : {}),
                  });
                  setSuccess(`Updated account for ${editUser.email}.`);
                  setEditUser(null);
                  await load();
                } catch (err) {
                  setError(formatApiError(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>First Name</Label>
                  <Input required value={editFirst} onChange={(e) => setEditFirst(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Last Name</Label>
                  <Input required value={editLast} onChange={(e) => setEditLast(e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                >
                  {USER_ROLES.filter((r) => r !== 'SUPER_ADMIN' || editUser.role === 'SUPER_ADMIN').map(
                    (r) => (
                      <option key={r} value={r}>
                        {roleLabel(r)}
                      </option>
                    ),
                  )}
                </Select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded border bg-muted/30 p-3 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                />
                <span>Account Active (unchecking immediately revokes refresh sessions)</span>
              </label>

              <div className="space-y-1.5">
                <Label>
                  Audit Reason {editRole !== editUser.role ? '* (required for role change)' : '(optional)'}
                </Label>
                <Input
                  required={editRole !== editUser.role}
                  minLength={editRole !== editUser.role ? 3 : undefined}
                  placeholder="Reason recorded in audit logs…"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditUser(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </Dialog>

        {/* Coordinator Scope Dialog */}
        <Dialog
          open={Boolean(scopeUser)}
          onClose={() => setScopeUser(null)}
          title={
            scopeUser
              ? `Coordinator Scope — ${scopeUser.firstName} ${scopeUser.lastName}`
              : 'Coordinator Scope'
          }
          description="Control whether this coordinator can see cases university-wide or only specific departments."
        >
          {scopeUser && (
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  await adminService.setCoordinatorScope(scopeUser.id, {
                    scopeType,
                    ...(scopeType === 'DEPARTMENT' ? { departmentIds: scopeDeptIds } : {}),
                  });
                  setSuccess(`Updated coordinator scope for ${scopeUser.firstName} ${scopeUser.lastName}.`);
                  setScopeUser(null);
                  await load();
                } catch (err) {
                  setError(formatApiError(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="space-y-1.5">
                <Label>Scope Type</Label>
                <Select
                  value={scopeType}
                  onChange={(e) => setScopeType(e.target.value as 'UNIVERSITY' | 'DEPARTMENT')}
                >
                  <option value="UNIVERSITY">University-wide (all cases)</option>
                  <option value="DEPARTMENT">Department-scoped</option>
                </Select>
              </div>

              {scopeType === 'DEPARTMENT' && (
                <div className="space-y-2">
                  <Label>Allowed Departments</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {departments.map((d) => (
                      <label
                        key={d.id}
                        className="flex cursor-pointer items-center gap-2 rounded border px-2.5 py-2 text-xs"
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary"
                          checked={scopeDeptIds.includes(d.id)}
                          onChange={() => setScopeDeptIds((prev) => toggleInArray(prev, d.id))}
                        />
                        <span>{d.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setScopeUser(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Save Scope
                </Button>
              </div>
            </form>
          )}
        </Dialog>
      </div>
    </AppShell>
  );
}
