'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  HelpCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Textarea } from '@/components/ui/textarea';
import { Timeline } from '@/components/ui/timeline';
import { useAuth } from '@/context/auth-context';
import { formatDateTime, formatEnumLabel, isOverdue, toDatetimeLocalValue } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import { lookupsService } from '@/services/lookups.service';
import { tasksService } from '@/services/tasks.service';
import {
  PRIORITIES,
  type CoordinatorCaseDto,
  type LookupOption,
  type Priority,
} from '@/types';
import { CoordinatorTaskModal } from './coordinator-task-modal';

interface DraftTaskRow {
  departmentId: string;
  title: string;
  instructions: string;
  priority: Priority;
  dueAt: string;
}

export function CoordinatorCaseDetail({ caseId }: { caseId: string }) {
  const { user } = useAuth();
  const [caseData, setCaseData] = useState<CoordinatorCaseDto | null>(null);
  const [allDepartments, setAllDepartments] = useState<LookupOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add department
  const [newDepartmentId, setNewDepartmentId] = useState('');

  // Message update
  const [updateBody, setUpdateBody] = useState('');

  // Dialogs
  const [activeDialog, setActiveDialog] = useState<
    null | 'request-info' | 'reject' | 'escalate' | 'close' | 'reopen' | 'create-tasks'
  >(null);
  const [confirmRemoveDept, setConfirmRemoveDept] = useState<LookupOption | null>(null);
  const [dialogInput, setDialogInput] = useState('');
  const [closeInternalNote, setCloseInternalNote] = useState('');
  const [reopenFollowUpId, setReopenFollowUpId] = useState<string | undefined>(undefined);

  // Batch create tasks
  const [draftTasks, setDraftTasks] = useState<DraftTaskRow[]>([
    {
      departmentId: '',
      title: '',
      instructions: '',
      priority: 'NORMAL',
      dueAt: toDatetimeLocalValue(3),
    },
  ]);

  // Selected task for detail modal
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cData, depts] = await Promise.all([
        casesService.getCoordinatorCase(caseId),
        lookupsService.getDepartments(),
      ]);
      setCaseData(cData);
      setAllDepartments(depts);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load case details.'));
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isOwner = Boolean(user && caseData?.coordinator?.id === user.id);
  const isEditable = caseData ? !['CLOSED', 'REJECTED'].includes(caseData.status) : false;

  const runAction = async (fn: () => Promise<void>, okText: string) => {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await fn();
      setSuccessMsg(okText);
      await loadData();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const openDialog = (
    kind: 'request-info' | 'reject' | 'escalate' | 'close' | 'reopen' | 'create-tasks',
    followUpId?: string,
  ) => {
    setDialogInput('');
    setCloseInternalNote('');
    setReopenFollowUpId(followUpId);
    if (kind === 'create-tasks') {
      setDraftTasks([
        {
          departmentId: allDepartments[0]?.id ?? '',
          title: '',
          instructions: '',
          priority: 'NORMAL',
          dueAt: toDatetimeLocalValue(3),
        },
      ]);
    }
    setActiveDialog(kind);
  };

  const availableToAddDepts = allDepartments.filter(
    (d) => !caseData?.departments.some((cd) => cd.id === d.id),
  );

  return (
    <AppShell
      title={caseData ? `${caseData.caseNumber}` : 'Case Orchestration'}
      subtitle={caseData?.summary}
      actions={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh case"
            onClick={() => void loadData()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/coordinator">
              <ArrowLeft className="h-4 w-4" />
              Workbench
            </Link>
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-40 w-full rounded-xl" />
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-64 w-full rounded-xl lg:col-span-2" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      ) : !caseData ? (
        <Alert variant="destructive">{error ?? 'Case not found.'}</Alert>
      ) : (
        <div className="space-y-6">
          {error && <Alert variant="destructive">{error}</Alert>}
          {successMsg && <Alert variant="success">{successMsg}</Alert>}

          {caseData.coordinator && !isOwner && (
            <Alert variant="warning">
              This case is owned by <strong>{caseData.coordinator.name}</strong>. You have read-only
              visibility within your coordinator scope.
            </Alert>
          )}

          {/* Header & Workflow Actions */}
          <Card>
            <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-primary">
                    {caseData.caseNumber}
                  </span>
                  <StatusBadge status={caseData.status} />
                  <StatusBadge status={caseData.priority} />
                </div>
                <CardTitle className="text-xl">{caseData.summary}</CardTitle>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  {caseData.student && (
                    <span>
                      Student: <strong className="text-foreground">{caseData.student.name}</strong>
                    </span>
                  )}
                  <span>
                    Coordinator:{' '}
                    <strong className="text-foreground">
                      {caseData.coordinator ? caseData.coordinator.name : 'Unassigned'}
                    </strong>
                  </span>
                  <span>Submitted: {formatDateTime(caseData.submittedAt ?? caseData.createdAt)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {caseData.categories.map((c) => (
                    <Badge key={c.id} variant="secondary">
                      {c.name}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {!caseData.coordinator && isEditable && (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await casesService.assignCoordinator(caseData.id);
                      }, 'You claimed ownership of this case.')
                    }
                  >
                    <UserCheck className="h-4 w-4" />
                    Claim Case
                  </Button>
                )}

                {isOwner && isEditable && (
                  <>
                    {['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE', 'REOPENED'].includes(
                      caseData.status,
                    ) && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => openDialog('create-tasks')}
                      >
                        <Plus className="h-4 w-4" />
                        Assign Tasks
                      </Button>
                    )}

                    {caseData.status === 'UNDER_REVIEW' && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => openDialog('request-info')}
                        >
                          <HelpCircle className="h-4 w-4" />
                          Request Info
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => openDialog('reject')}
                        >
                          <XCircle className="h-4 w-4" />
                          Reject
                        </Button>
                      </>
                    )}

                    {['ASSIGNED', 'IN_PROGRESS'].includes(caseData.status) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => openDialog('escalate')}
                      >
                        <AlertTriangle className="h-4 w-4" />
                        Escalate
                      </Button>
                    )}

                    {caseData.status === 'READY_TO_CLOSE' && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => openDialog('close')}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Close Case
                      </Button>
                    )}
                  </>
                )}

                {isOwner && caseData.status === 'CLOSED' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => openDialog('reopen')}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reopen Case
                  </Button>
                )}
              </div>
            </CardHeader>

            {caseData.description && (
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {caseData.description}
                </p>
              </CardContent>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left 2 columns: Tasks, Student Messages, Follow-ups */}
            <div className="space-y-6 lg:col-span-2">
              {/* Department Tasks */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Department Tasks ({caseData.tasks.length})
                    </CardTitle>
                    <CardDescription>
                      Each participating department receives its own scoped child task.
                    </CardDescription>
                  </div>
                  {isOwner &&
                    ['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE', 'REOPENED'].includes(
                      caseData.status,
                    ) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openDialog('create-tasks')}
                      >
                        <Plus className="h-4 w-4" />
                        Add Task
                      </Button>
                    )}
                </CardHeader>
                <CardContent>
                  {caseData.tasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No department tasks created yet. Claim this case and assign tasks to engage
                      departments.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {caseData.tasks.map((t) => (
                        <div
                          key={t.id ?? t.taskNumber}
                          className="rounded-lg border bg-muted/20 p-4 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-primary">
                                {t.taskNumber}
                              </span>
                              <span className="font-semibold text-foreground">
                                {t.departmentName}
                              </span>
                              <StatusBadge status={t.status} />
                              {isOverdue(t.dueAt, t.status) && (
                                <Badge variant="destructive" className="text-[10px]">
                                  Overdue
                                </Badge>
                              )}
                            </div>

                            {t.id && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedTaskId(t.id!)}
                              >
                                {t.status === 'WAITING_FOR_INFORMATION'
                                  ? 'Respond / Manage'
                                  : 'Manage Task'}
                              </Button>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                            <span>Assignee: {t.assigneeName ?? 'Unassigned'}</span>
                            <span>Due: {formatDateTime(t.dueAt)}</span>
                            <span>Notes: {t.notes?.length ?? 0}</span>
                          </div>

                          {t.completionSummary && (
                            <p className="mt-2 rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                              <strong>Completion Summary:</strong> {t.completionSummary}
                            </p>
                          )}

                          {t.notes && t.notes.length > 0 && (
                            <div className="mt-3 space-y-1.5 border-t pt-2">
                              {t.notes.slice(-2).map((n, idx) => (
                                <div key={n.id ?? idx} className="text-xs text-muted-foreground">
                                  <strong className="text-foreground">{n.authorName}</strong> (
                                  {formatEnumLabel(n.visibility)}): {n.content}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Student-Visible Messages */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquare className="h-4 w-4" />
                    Student Conversation
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {caseData.messages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No messages exchanged with the student yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {caseData.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg border p-3.5 text-sm ${
                            m.type === 'INFO_REQUEST'
                              ? 'border-amber-200 bg-amber-50/60'
                              : m.type === 'REPLY'
                                ? 'border-sky-200 bg-sky-50/50'
                                : 'bg-muted/30'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-semibold">
                              {m.sender.name} ({formatEnumLabel(m.type)})
                            </span>
                            <span className="text-muted-foreground">
                              {formatDateTime(m.createdAt)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && isEditable && (
                    <form
                      className="space-y-3 border-t pt-4"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!updateBody.trim()) return;
                        void runAction(async () => {
                          await casesService.sendUpdate(caseData.id, updateBody.trim());
                          setUpdateBody('');
                        }, 'Update sent to student.');
                      }}
                    >
                      <Label htmlFor="coord-update">Send Student-Visible Update</Label>
                      <Textarea
                        id="coord-update"
                        rows={3}
                        required
                        placeholder="Share a clear progress update with the student…"
                        value={updateBody}
                        onChange={(e) => setUpdateBody(e.target.value)}
                      />
                      <div className="flex justify-end">
                        <Button type="submit" size="sm" disabled={busy}>
                          <Send className="h-4 w-4" />
                          Send Update
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>

              {/* Student Follow-Ups */}
              {caseData.followUps.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Student Follow-Ups ({caseData.followUps.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {caseData.followUps.map((fu) => (
                      <div key={fu.id} className="rounded-lg border p-3.5 text-sm">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge status={fu.status} />
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(fu.createdAt)}
                          </span>
                        </div>
                        <p className="text-foreground">{fu.message}</p>
                        {isOwner && caseData.status === 'CLOSED' && fu.status === 'OPEN' && (
                          <div className="mt-3">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openDialog('reopen', fu.id)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reopen Case for This Follow-Up
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Sidebar: Participating Departments + Timeline */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Building2 className="h-4 w-4" />
                    Participating Departments
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {caseData.departments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No departments added to this case yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {caseData.departments.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                        >
                          <span>{d.name}</span>
                          {isOwner && isEditable && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              aria-label={`Remove ${d.name}`}
                              disabled={busy}
                              onClick={() => setConfirmRemoveDept(d)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && isEditable && availableToAddDepts.length > 0 && (
                    <div className="flex gap-2 border-t pt-3">
                      <Select
                        aria-label="Add department"
                        value={newDepartmentId}
                        onChange={(e) => setNewDepartmentId(e.target.value)}
                      >
                        <option value="">Select department…</option>
                        {availableToAddDepts.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </Select>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || !newDepartmentId}
                        onClick={() =>
                          void runAction(async () => {
                            await casesService.addDepartment(caseData.id, newDepartmentId);
                            setNewDepartmentId('');
                          }, 'Department added to case.')
                        }
                      >
                        Add
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Consolidated Timeline</CardTitle>
                </CardHeader>
                <CardContent>
                  <Timeline entries={caseData.timeline} />
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Workflow Dialogs */}
          <Dialog
            open={activeDialog === 'request-info'}
            onClose={() => setActiveDialog(null)}
            title="Request Information from Student"
            description="Moves the case to Waiting for Student and notifies the student."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!dialogInput.trim()) return;
                void runAction(async () => {
                  await casesService.requestInfo(caseData.id, dialogInput.trim());
                  setActiveDialog(null);
                }, 'Information request sent to student.');
              }}
            >
              <Textarea
                required
                rows={4}
                placeholder="Explain what details or documents you need from the student…"
                value={dialogInput}
                onChange={(e) => setDialogInput(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Send Request
                </Button>
              </div>
            </form>
          </Dialog>

          <Dialog
            open={activeDialog === 'reject'}
            onClose={() => setActiveDialog(null)}
            title="Reject Case"
            description="Provide a clear student-safe reason for not accepting this case."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!dialogInput.trim()) return;
                void runAction(async () => {
                  await casesService.reject(caseData.id, dialogInput.trim());
                  setActiveDialog(null);
                }, 'Case rejected.');
              }}
            >
              <Textarea
                required
                rows={4}
                placeholder="Reason for rejecting this request…"
                value={dialogInput}
                onChange={(e) => setDialogInput(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={busy}>
                  Reject Case
                </Button>
              </div>
            </form>
          </Dialog>

          <Dialog
            open={activeDialog === 'escalate'}
            onClose={() => setActiveDialog(null)}
            title="Escalate Case"
            description="One-time escalation notifies overdue task assignees and Super Admins."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!dialogInput.trim()) return;
                void runAction(async () => {
                  await casesService.escalate(caseData.id, dialogInput.trim());
                  setActiveDialog(null);
                }, 'Case escalated.');
              }}
            >
              <Textarea
                required
                rows={4}
                placeholder="Describe why this case requires escalation…"
                value={dialogInput}
                onChange={(e) => setDialogInput(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={busy}>
                  Confirm Escalation
                </Button>
              </div>
            </form>
          </Dialog>

          <Dialog
            open={activeDialog === 'close'}
            onClose={() => setActiveDialog(null)}
            title="Close Case"
            description="Write a student-visible closing summary (10–1000 characters) and optional internal team note."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (dialogInput.trim().length < 10) {
                  setError('Closing summary must be at least 10 characters.');
                  return;
                }
                void runAction(async () => {
                  await casesService.close(caseData.id, dialogInput.trim(), closeInternalNote);
                  setActiveDialog(null);
                }, 'Case closed and student notified.');
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="closing-summary">Student-Visible Closing Summary *</Label>
                <Textarea
                  id="closing-summary"
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  placeholder="Summarize the outcome and next steps for the student…"
                  value={dialogInput}
                  onChange={(e) => setDialogInput(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="closing-internal">Internal Case-Team Note (Optional)</Label>
                <Textarea
                  id="closing-internal"
                  rows={2}
                  placeholder="Internal handoff note (not visible to student)…"
                  value={closeInternalNote}
                  onChange={(e) => setCloseInternalNote(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Close Case
                </Button>
              </div>
            </form>
          </Dialog>

          <Dialog
            open={activeDialog === 'reopen'}
            onClose={() => setActiveDialog(null)}
            title="Reopen Closed Case"
            description={
              reopenFollowUpId
                ? 'Reopens the case and marks the selected student follow-up as handled.'
                : 'Reopens the case so you can create new department tasks.'
            }
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!dialogInput.trim()) return;
                void runAction(async () => {
                  await casesService.reopen(caseData.id, dialogInput.trim(), reopenFollowUpId);
                  setActiveDialog(null);
                }, 'Case reopened.');
              }}
            >
              <Textarea
                required
                rows={3}
                placeholder="Reason for reopening this case…"
                value={dialogInput}
                onChange={(e) => setDialogInput(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Reopen Case
                </Button>
              </div>
            </form>
          </Dialog>

          {/* Batch Create Tasks Dialog */}
          <Dialog
            open={activeDialog === 'create-tasks'}
            onClose={() => setActiveDialog(null)}
            title="Create Department Tasks"
            description="Assign 1 to 6 department tasks in one transaction. Each department can have one open task at a time."
            maxWidthClass="max-w-2xl"
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await tasksService.createBatch(
                    caseData.id,
                    draftTasks.map((row) => ({
                      departmentId: row.departmentId,
                      title: row.title.trim(),
                      ...(row.instructions.trim() ? { instructions: row.instructions.trim() } : {}),
                      priority: row.priority,
                      dueAt: new Date(row.dueAt).toISOString(),
                    })),
                  );
                  setActiveDialog(null);
                }, `Created ${draftTasks.length} department task${draftTasks.length > 1 ? 's' : ''}.`);
              }}
            >
              <div className="space-y-4">
                {draftTasks.map((row, index) => (
                  <div key={index} className="space-y-3 rounded-lg border bg-muted/20 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Task #{index + 1}
                      </span>
                      {draftTasks.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDraftTasks((prev) => prev.filter((_, i) => i !== index))
                          }
                        >
                          Remove
                        </Button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Department *</Label>
                        <Select
                          required
                          value={row.departmentId}
                          onChange={(e) =>
                            setDraftTasks((prev) =>
                              prev.map((item, i) =>
                                i === index ? { ...item, departmentId: e.target.value } : item,
                              ),
                            )
                          }
                        >
                          <option value="">Select department…</option>
                          {allDepartments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label>Priority</Label>
                        <Select
                          value={row.priority}
                          onChange={(e) =>
                            setDraftTasks((prev) =>
                              prev.map((item, i) =>
                                i === index
                                  ? { ...item, priority: e.target.value as Priority }
                                  : item,
                              ),
                            )
                          }
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {formatEnumLabel(p)}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label>Task Title * (min 3 chars)</Label>
                      <Input
                        required
                        minLength={3}
                        maxLength={200}
                        placeholder="e.g. Review exam deferral eligibility"
                        value={row.title}
                        onChange={(e) =>
                          setDraftTasks((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, title: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label>Instructions (Optional)</Label>
                      <Textarea
                        rows={2}
                        placeholder="Context or actions needed from this department…"
                        value={row.instructions}
                        onChange={(e) =>
                          setDraftTasks((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, instructions: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label>Due Date & Time * (must be in the future)</Label>
                      <Input
                        type="datetime-local"
                        required
                        value={row.dueAt}
                        onChange={(e) =>
                          setDraftTasks((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, dueAt: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>

              {draftTasks.length < 6 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDraftTasks((prev) => [
                      ...prev,
                      {
                        departmentId: '',
                        title: '',
                        instructions: '',
                        priority: 'NORMAL',
                        dueAt: toDatetimeLocalValue(3),
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4" />
                  Add Another Task ({draftTasks.length}/6)
                </Button>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setActiveDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Create Tasks
                </Button>
              </div>
            </form>
          </Dialog>

          {/* Confirm Remove Department Dialog */}
          <Dialog
            open={Boolean(confirmRemoveDept)}
            onClose={() => setConfirmRemoveDept(null)}
            title="Remove Department from Case"
            description={
              confirmRemoveDept
                ? `Remove "${confirmRemoveDept.name}" from ${caseData.caseNumber}? This is only allowed if the department has no open tasks.`
                : undefined
            }
          >
            {confirmRemoveDept && (
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmRemoveDept(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => {
                    const dept = confirmRemoveDept;
                    setConfirmRemoveDept(null);
                    void runAction(async () => {
                      await casesService.removeDepartment(caseData.id, dept.id);
                    }, `Removed ${dept.name} from case.`);
                  }}
                >
                  Remove Department
                </Button>
              </div>
            )}
          </Dialog>

          {/* Task Management Modal */}
          <CoordinatorTaskModal
            taskId={selectedTaskId}
            isOwner={isOwner}
            caseEditable={isEditable}
            onClose={() => setSelectedTaskId(null)}
            onUpdated={loadData}
          />
        </div>
      )}
    </AppShell>
  );
}
