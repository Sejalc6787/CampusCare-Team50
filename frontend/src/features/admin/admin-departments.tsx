'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, Pencil, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { adminService } from '@/services/admin.service';
import { formatApiError } from '@/services/api';
import type { AdminDepartment, AdminUser } from '@/types';

export function AdminDepartments() {
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [staffUsers, setStaffUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create / Edit dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDepartment | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSensitive, setIsSensitive] = useState(false);

  // Members dialog
  const [membersDept, setMembersDept] = useState<AdminDepartment | null>(null);
  const [addMemberUserId, setAddMemberUserId] = useState('');
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<AdminUser | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [depts, staffRes] = await Promise.all([
        adminService.listDepartments(),
        adminService.listUsers({ role: 'DEPARTMENT_STAFF', page: 1, limit: 100 }),
      ]);
      setDepartments(depts);
      setStaffUsers(staffRes.items);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load departments.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setDescription('');
    setIsActive(true);
    setIsSensitive(false);
    setFormOpen(true);
  };

  const openEdit = (dept: AdminDepartment) => {
    setEditing(dept);
    setCode(dept.code);
    setName(dept.name);
    setDescription(dept.description ?? '');
    setIsActive(dept.isActive);
    setIsSensitive(dept.isSensitive);
    setFormOpen(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (editing) {
        await adminService.updateDepartment(editing.id, {
          name: name.trim(),
          description: description.trim() || null,
          is_active: isActive,
          is_sensitive: isSensitive,
        });
        setSuccess(`Updated department "${name.trim()}".`);
      } else {
        await adminService.createDepartment({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || null,
          is_active: isActive,
          is_sensitive: isSensitive,
        });
        setSuccess(`Created department "${name.trim()}".`);
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const membersOfSelected = membersDept
    ? staffUsers.filter((u) => u.memberships?.some((m) => m.departmentId === membersDept.id))
    : [];
  const nonMembersOfSelected = membersDept
    ? staffUsers.filter(
        (u) => u.isActive && !u.memberships?.some((m) => m.departmentId === membersDept.id),
      )
    : [];

  return (
    <AppShell
      title="Departments & Memberships"
      subtitle="Configure university support units, sensitive-data flags, and staff rosters"
      actions={
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Department
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Loading departments…
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Privacy Level</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Active Staff</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {departments.map((dept) => {
                    const count = staffUsers.filter((u) =>
                      u.memberships?.some((m) => m.departmentId === dept.id),
                    ).length;
                    return (
                      <TableRow key={dept.id}>
                        <TableCell className="font-mono text-xs font-bold text-primary">
                          {dept.code}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-foreground">{dept.name}</p>
                          {dept.description && (
                            <p className="line-clamp-1 text-xs text-muted-foreground">
                              {dept.description}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {dept.isSensitive ? (
                            <Badge variant="outline" className="gap-1 border-amber-300 text-amber-900">
                              <Lock className="h-3 w-3" />
                              Sensitive
                            </Badge>
                          ) : (
                            <Badge variant="secondary">Standard</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={dept.isActive ? 'default' : 'outline'}>
                            {dept.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{count}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setMembersDept(dept);
                                setAddMemberUserId('');
                              }}
                            >
                              <Users className="h-3.5 w-3.5" />
                              Members
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openEdit(dept)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Create / Edit Department Dialog */}
        <Dialog
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title={editing ? `Edit ${editing.name}` : 'Create Department'}
        >
          <form onSubmit={handleSaveDepartment} className="space-y-4">
            {!editing && (
              <div className="space-y-1.5">
                <Label htmlFor="dept-code">Code * (2–30 chars)</Label>
                <Input
                  id="dept-code"
                  required
                  minLength={2}
                  maxLength={30}
                  placeholder="e.g. HOUSING"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="dept-name">Department Name *</Label>
              <Input
                id="dept-name"
                required
                minLength={2}
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dept-desc">Description</Label>
              <Textarea
                id="dept-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Active (available for new task assignments)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={isSensitive}
                  onChange={(e) => setIsSensitive(e.target.checked)}
                />
                <span>Sensitive department (hides notes & completion summaries from sibling teams)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Department'}
              </Button>
            </div>
          </form>
        </Dialog>

        {/* Manage Members Dialog */}
        <Dialog
          open={Boolean(membersDept)}
          onClose={() => setMembersDept(null)}
          title={membersDept ? `Members — ${membersDept.name}` : 'Members'}
          description="Add or remove active department staff members."
        >
          {membersDept && (
            <div className="space-y-4">
              <div className="space-y-2">
                {membersOfSelected.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No staff members currently assigned to this department.
                  </p>
                ) : (
                  membersOfSelected.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {member.firstName} {member.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">{member.email}</p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        disabled={busy}
                        onClick={() => setConfirmRemoveMember(member)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>

              {nonMembersOfSelected.length > 0 && (
                <div className="flex gap-2 border-t pt-4">
                  <Select
                    aria-label="Add staff member"
                    value={addMemberUserId}
                    onChange={(e) => setAddMemberUserId(e.target.value)}
                  >
                    <option value="">Select staff member to add…</option>
                    {nonMembersOfSelected.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName} ({u.email})
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    disabled={busy || !addMemberUserId}
                    onClick={async () => {
                      if (!addMemberUserId) return;
                      setBusy(true);
                      setError(null);
                      try {
                        await adminService.addDepartmentMember(membersDept.id, addMemberUserId);
                        setAddMemberUserId('');
                        setSuccess('Department member added.');
                        await load();
                      } catch (err) {
                        setError(formatApiError(err));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}
            </div>
          )}
        </Dialog>
        {/* Confirm Remove Member Dialog */}
        <Dialog
          open={Boolean(confirmRemoveMember && membersDept)}
          onClose={() => setConfirmRemoveMember(null)}
          title="Remove Staff Member"
          description={
            confirmRemoveMember && membersDept
              ? `Remove ${confirmRemoveMember.firstName} ${confirmRemoveMember.lastName} from ${membersDept.name}?`
              : undefined
          }
        >
          {confirmRemoveMember && membersDept && (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmRemoveMember(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={async () => {
                  const member = confirmRemoveMember;
                  const dept = membersDept;
                  setConfirmRemoveMember(null);
                  setBusy(true);
                  setError(null);
                  try {
                    await adminService.removeDepartmentMember(dept.id, member.id);
                    setSuccess(`Removed ${member.firstName} ${member.lastName}.`);
                    await load();
                  } catch (err) {
                    setError(formatApiError(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Remove Member
              </Button>
            </div>
          )}
        </Dialog>
      </div>
    </AppShell>
  );
}
