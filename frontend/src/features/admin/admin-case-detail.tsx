'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, UserCog } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Timeline } from '@/components/ui/timeline';
import { formatDateTime } from '@/lib/format';
import { adminService } from '@/services/admin.service';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import type { AdminCaseDto, AdminUser } from '@/types';

export function AdminCaseDetail({ caseId }: { caseId: string }) {
  const [caseData, setCaseData] = useState<AdminCaseDto | null>(null);
  const [coordinators, setCoordinators] = useState<AdminUser[]>([]);
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cData, coordRes] = await Promise.all([
        casesService.getAdminCase(caseId),
        adminService.listUsers({ role: 'COORDINATOR', active: true, page: 1, limit: 100 }),
      ]);
      setCaseData(cData);
      setCoordinators(coordRes.items);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load case metadata.'));
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCoordinatorId) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await casesService.assignCoordinator(caseId, selectedCoordinatorId);
      setSuccess('Coordinator assignment updated and recorded in audit logs.');
      setSelectedCoordinatorId('');
      await load();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title={caseData ? caseData.caseNumber : 'Admin Case Inspection'}
      subtitle="Privacy-scoped administrative metadata & coordinator reassignment"
      actions={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh case"
            onClick={() => void load()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/cases">
              <ArrowLeft className="h-4 w-4" />
              All Cases
            </Link>
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : !caseData ? (
        <Alert variant="destructive">{error ?? 'Case not found.'}</Alert>
      ) : (
        <div className="space-y-6">
          {error && <Alert variant="destructive">{error}</Alert>}
          {success && <Alert variant="success">{success}</Alert>}

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">
                      {caseData.caseNumber}
                    </span>
                    <StatusBadge status={caseData.status} />
                    <StatusBadge status={caseData.priority} />
                  </div>
                  <CardTitle className="pt-1 text-base">Operational Summary</CardTitle>
                  <CardDescription>
                    Student personal text, case summaries, and internal notes are intentionally
                    withheld from the Super Admin view.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Current Coordinator</p>
                    <p className="font-medium">{caseData.coordinator ?? 'Unassigned'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Tasks</p>
                    <p className="font-medium">{caseData.taskCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Submitted</p>
                    <p className="font-medium">
                      {formatDateTime(caseData.submittedAt ?? caseData.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Departments</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {caseData.departments.length === 0 ? (
                        <span className="text-muted-foreground">None yet</span>
                      ) : (
                        caseData.departments.map((d) => (
                          <Badge key={d.id} variant="secondary">
                            {d.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {!['CLOSED', 'REJECTED'].includes(caseData.status) && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <UserCog className="h-4 w-4" />
                      Assign / Reassign Coordinator
                    </CardTitle>
                    <CardDescription>
                      This action is logged in the university audit trail and notifies the student.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleReassign} className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[240px] flex-1 space-y-1.5">
                        <Label htmlFor="coord-select">Select Active Coordinator</Label>
                        <Select
                          id="coord-select"
                          required
                          value={selectedCoordinatorId}
                          onChange={(e) => setSelectedCoordinatorId(e.target.value)}
                        >
                          <option value="">Choose coordinator…</option>
                          {coordinators.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.firstName} {c.lastName} ({c.email})
                            </option>
                          ))}
                        </Select>
                      </div>
                      <Button type="submit" disabled={saving || !selectedCoordinatorId}>
                        {saving ? 'Saving…' : 'Assign Coordinator'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Operational Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                <Timeline entries={caseData.timeline} />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
