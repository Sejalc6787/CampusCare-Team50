'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  Lock,
  MessageSquarePlus,
  Play,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Textarea } from '@/components/ui/textarea';
import { Timeline } from '@/components/ui/timeline';
import { useAuth } from '@/context/auth-context';
import { formatDateTime, formatEnumLabel, isOverdue } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import { tasksService } from '@/services/tasks.service';
import type { DepartmentCaseDto, NoteVisibility, TaskDetailDto } from '@/types';

export function DepartmentTaskDetail({ taskId }: { taskId: string }) {
  const { user } = useAuth();
  const [task, setTask] = useState<TaskDetailDto | null>(null);
  const [caseBlock, setCaseBlock] = useState<DepartmentCaseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Dialog states
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [infoNote, setInfoNote] = useState('');

  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completionSummary, setCompletionSummary] = useState('');

  // Note form
  const [noteContent, setNoteContent] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<NoteVisibility>('CASE_TEAM_INTERNAL');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const taskData = await tasksService.getById(taskId);
      setTask(taskData);
      try {
        const block = await casesService.getDepartmentCase(taskData.case.id);
        setCaseBlock(block);
      } catch {
        setCaseBlock(null);
      }
    } catch (err) {
      setError(formatApiError(err, 'Unable to load task workbench.'));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const isAssignee = Boolean(user && task?.assignee?.id === user.id);
  const isCaseEditable = task ? !['CLOSED', 'REJECTED'].includes(task.case.status) : false;
  const isResolved = task
    ? ['COMPLETED', 'CANCELLED', 'WAIVED'].includes(task.status)
    : false;

  const runAction = async (fn: () => Promise<void>, okText: string) => {
    setBusyAction(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await fn();
      setSuccessMsg(okText);
      await loadAll();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <AppShell
      title={task ? `${task.taskNumber} — ${task.title}` : 'Task Workbench'}
      subtitle={task ? `${task.department.name} · Parent Case ${task.case.caseNumber}` : undefined}
      actions={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh task"
            onClick={() => void loadAll()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/department">
              <ArrowLeft className="h-4 w-4" />
              Back to Queue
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
      ) : !task ? (
        <Alert variant="destructive">{error ?? 'Task not found.'}</Alert>
      ) : (
        <div className="space-y-6">
          {error && <Alert variant="destructive">{error}</Alert>}
          {successMsg && <Alert variant="success">{successMsg}</Alert>}

          {/* Task Header & Action Bar */}
          <Card>
            <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-primary">{task.taskNumber}</span>
                  <StatusBadge status={task.status} />
                  <StatusBadge status={task.priority} />
                  {isOverdue(task.dueAt, task.status) && (
                    <Badge variant="destructive">Overdue</Badge>
                  )}
                </div>
                <CardTitle className="text-xl">{task.title}</CardTitle>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>
                    Department: <strong className="text-foreground">{task.department.name}</strong>
                  </span>
                  <span>
                    Assignee:{' '}
                    <strong className="text-foreground">
                      {task.assignee ? task.assignee.name : 'Unassigned'}
                    </strong>
                  </span>
                  <span>
                    Due: <strong className="text-foreground">{formatDateTime(task.dueAt)}</strong>
                  </span>
                </div>
              </div>

              {isCaseEditable && !isResolved && (
                <div className="flex flex-wrap gap-2">
                  {task.status === 'PENDING' && !task.assignee && (
                    <Button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        void runAction(async () => {
                          await tasksService.claim(task.id);
                        }, 'Task claimed and assigned to you.')
                      }
                    >
                      <UserCheck className="h-4 w-4" />
                      Claim Task
                    </Button>
                  )}

                  {isAssignee &&
                    (task.status === 'ASSIGNED' || task.status === 'WAITING_FOR_INFORMATION') && (
                      <Button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void runAction(async () => {
                            await tasksService.updateStatus(task.id, 'IN_PROGRESS');
                          }, 'Task moved to In Progress.')
                        }
                      >
                        <Play className="h-4 w-4" />
                        Start / In Progress
                      </Button>
                    )}

                  {isAssignee && task.status === 'IN_PROGRESS' && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busyAction}
                        onClick={() => setInfoDialogOpen(true)}
                      >
                        <HelpCircle className="h-4 w-4" />
                        Request Info
                      </Button>
                      <Button
                        type="button"
                        disabled={busyAction}
                        onClick={() => setCompleteDialogOpen(true)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Complete Task
                      </Button>
                    </>
                  )}
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {task.instructions && (
                <div className="rounded-lg border bg-muted/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Coordinator Instructions
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                    {task.instructions}
                  </p>
                </div>
              )}

              {task.completionSummary && (
                <Alert variant="success">
                  <strong>Completion Summary:</strong> {task.completionSummary}
                </Alert>
              )}

              {!isAssignee && task.assignee && !isResolved && (
                <Alert variant="warning">
                  This task is assigned to <strong>{task.assignee.name}</strong>. Only the assignee
                  can change status, complete the task, or add notes.
                </Alert>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left 2 cols: Own Task Notes + Sibling Department Tasks */}
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquarePlus className="h-4 w-4" />
                    Task Notes
                  </CardTitle>
                  <CardDescription>
                    Share coordination notes with the case team or keep internal notes scoped to
                    your department.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {task.notes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No notes on this task yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {task.notes.map((note) => (
                        <div key={note.id} className="rounded-lg border bg-muted/20 p-3.5 text-sm">
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-foreground">
                              {note.authorName} · {note.departmentName}
                            </span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-[11px]">
                                {formatEnumLabel(note.visibility)}
                              </Badge>
                              <span className="text-muted-foreground">
                                {formatDateTime(note.createdAt)}
                              </span>
                            </div>
                          </div>
                          <p className="whitespace-pre-wrap text-foreground">{note.content}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {isAssignee && isCaseEditable && (
                    <form
                      className="space-y-3 border-t pt-4"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!noteContent.trim()) return;
                        void runAction(async () => {
                          await tasksService.addNote(task.id, noteContent.trim(), noteVisibility);
                          setNoteContent('');
                        }, 'Task note added.');
                      }}
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="note-visibility">Visibility</Label>
                          <Select
                            id="note-visibility"
                            value={noteVisibility}
                            onChange={(e) => setNoteVisibility(e.target.value as NoteVisibility)}
                          >
                            <option value="CASE_TEAM_INTERNAL">
                              Case Team Internal (Coordinator + Participating Depts)
                            </option>
                            <option value="DEPARTMENT_INTERNAL">
                              Department Internal (Coordinator + Own Dept Only)
                            </option>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="note-content">Note Content</Label>
                        <Textarea
                          id="note-content"
                          required
                          rows={3}
                          placeholder="Add an update or handoff note…"
                          value={noteContent}
                          onChange={(e) => setNoteContent(e.target.value)}
                        />
                      </div>

                      <div className="flex justify-end">
                        <Button type="submit" size="sm" disabled={busyAction}>
                          Add Note
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>

              {/* Sibling Department Tasks (Shared Full Case Block) */}
              {caseBlock && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Other Participating Departments (Read-Only)
                    </CardTitle>
                    <CardDescription>
                      Shared visibility across the parent case so departments stay aligned. Sensitive
                      departments show status and due date only.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {caseBlock.siblingTasks.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No other department tasks are currently linked to this case.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {caseBlock.siblingTasks.map((sib) => (
                          <div
                            key={sib.taskNumber}
                            className="rounded-lg border bg-muted/20 p-4 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-primary">
                                  {sib.taskNumber}
                                </span>
                                <span className="font-semibold text-foreground">
                                  {sib.departmentName}
                                </span>
                                {sib.isSensitive && (
                                  <Badge variant="outline" className="gap-1 text-[11px]">
                                    <Lock className="h-3 w-3" />
                                    Sensitive — Details Restricted
                                  </Badge>
                                )}
                              </div>
                              <StatusBadge status={sib.status} />
                            </div>

                            <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                              <span>Due: {formatDateTime(sib.dueAt)}</span>
                              {sib.assigneeName && <span>Assignee: {sib.assigneeName}</span>}
                            </div>

                            {sib.completionSummary && (
                              <p className="mt-2 rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                                <strong>Completion:</strong> {sib.completionSummary}
                              </p>
                            )}

                            {sib.notes && sib.notes.length > 0 && (
                              <div className="mt-3 space-y-2 border-t pt-2">
                                <p className="text-xs font-semibold text-muted-foreground">
                                  Case-Team Shared Notes
                                </p>
                                {sib.notes.map((n, idx) => (
                                  <div key={idx} className="rounded bg-background p-2.5 text-xs">
                                    <span className="font-semibold">{n.authorName}:</span>{' '}
                                    {n.content}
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
              )}
            </div>

            {/* Right Sidebar: Shared Case Context + Timeline */}
            <div className="space-y-6">
              {caseBlock && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Parent Case Context</CardTitle>
                    <CardDescription>
                      Shared support context (student personal contact info is hidden).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {caseBlock.caseContext.caseNumber}
                      </span>
                      <StatusBadge status={caseBlock.caseContext.status} />
                      <StatusBadge status={caseBlock.caseContext.priority} />
                    </div>
                    <p className="font-medium text-foreground">{caseBlock.caseContext.summary}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {caseBlock.caseContext.supportCategories.map((cat) => (
                        <Badge key={cat} variant="secondary" className="text-[11px]">
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {caseBlock && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Case Timeline</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Timeline entries={caseBlock.timeline} />
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* Request Info Dialog */}
          <Dialog
            open={infoDialogOpen}
            onClose={() => setInfoDialogOpen(false)}
            title="Request Information from Coordinator"
            description="Pause this task in Waiting for Information and send a required note to the case coordinator."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!infoNote.trim()) return;
                void runAction(async () => {
                  await tasksService.updateStatus(
                    task.id,
                    'WAITING_FOR_INFORMATION',
                    infoNote.trim(),
                  );
                  setInfoNote('');
                  setInfoDialogOpen(false);
                }, 'Task marked as Waiting for Information and coordinator notified.');
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="info-note">What information do you need? *</Label>
                <Textarea
                  id="info-note"
                  required
                  rows={4}
                  placeholder="Describe the clarification or documentation needed from the coordinator…"
                  value={infoNote}
                  onChange={(e) => setInfoNote(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setInfoDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busyAction}>
                  Submit Request
                </Button>
              </div>
            </form>
          </Dialog>

          {/* Complete Task Dialog */}
          <Dialog
            open={completeDialogOpen}
            onClose={() => setCompleteDialogOpen(false)}
            title="Complete Task"
            description="Provide a clear completion summary (at least 10 characters) for the coordinator."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (completionSummary.trim().length < 10) {
                  setError('Completion summary must be at least 10 characters.');
                  return;
                }
                void runAction(async () => {
                  await tasksService.complete(task.id, completionSummary.trim());
                  setCompletionSummary('');
                  setCompleteDialogOpen(false);
                }, 'Task marked as Completed.');
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="completion-summary">Completion Summary * (min 10 characters)</Label>
                <Textarea
                  id="completion-summary"
                  required
                  minLength={10}
                  rows={4}
                  placeholder="Summarize actions taken and outcomes for the case coordinator…"
                  value={completionSummary}
                  onChange={(e) => setCompletionSummary(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCompleteDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busyAction}>
                  Complete Task
                </Button>
              </div>
            </form>
          </Dialog>
        </div>
      )}
    </AppShell>
  );
}
