'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, formatEnumLabel, toDatetimeLocalValue } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { tasksService } from '@/services/tasks.service';
import {
  NOTE_VISIBILITIES,
  PRIORITIES,
  type NoteVisibility,
  type Priority,
  type TaskDetailDto,
} from '@/types';

export function CoordinatorTaskModal({
  taskId,
  isOwner,
  caseEditable,
  onClose,
  onUpdated,
}: {
  taskId: string | null;
  isOwner: boolean;
  caseEditable: boolean;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}) {
  const [task, setTask] = useState<TaskDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Edit fields
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [dueAt, setDueAt] = useState('');

  // Respond / Reason / Note
  const [responseMsg, setResponseMsg] = useState('');
  const [reason, setReason] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<NoteVisibility>('CASE_TEAM_INTERNAL');

  const loadTask = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await tasksService.getById(taskId);
      setTask(data);
      setTitle(data.title);
      setInstructions(data.instructions ?? '');
      setPriority(data.priority);
      setDueAt(
        data.dueAt ? new Date(data.dueAt).toISOString().slice(0, 16) : toDatetimeLocalValue(3),
      );
    } catch (err) {
      setError(formatApiError(err, 'Unable to load task details.'));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    setSuccess(null);
    setReason('');
    setResponseMsg('');
    setNoteContent('');
    if (taskId) void loadTask();
  }, [taskId, loadTask]);

  const run = async (fn: () => Promise<void>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await loadTask();
      await onUpdated();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const isResolved = task
    ? ['COMPLETED', 'CANCELLED', 'WAIVED'].includes(task.status)
    : false;

  return (
    <Dialog
      open={Boolean(taskId)}
      onClose={onClose}
      title={task ? `${task.taskNumber} — ${task.department.name}` : 'Task Details'}
      description={task ? `Status: ${formatEnumLabel(task.status)}` : undefined}
      maxWidthClass="max-w-2xl"
    >
      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading task…</p>
      ) : !task ? (
        <Alert variant="destructive">{error ?? 'Task could not be loaded.'}</Alert>
      ) : (
        <div className="space-y-5">
          {error && <Alert variant="destructive">{error}</Alert>}
          {success && <Alert variant="success">{success}</Alert>}

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <StatusBadge status={task.status} />
            <StatusBadge status={task.priority} />
            <span>Assignee: {task.assignee ? task.assignee.name : 'Unassigned'}</span>
            <span>Due: {formatDateTime(task.dueAt)}</span>
          </div>

          {task.completionSummary && (
            <Alert variant="success">
              <strong>Completion Summary:</strong> {task.completionSummary}
            </Alert>
          )}

          {/* Respond to WAITING_FOR_INFORMATION */}
          {isOwner && caseEditable && task.status === 'WAITING_FOR_INFORMATION' && (
            <form
              className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!responseMsg.trim()) return;
                void run(async () => {
                  await tasksService.respond(task.id, responseMsg.trim());
                  setResponseMsg('');
                }, 'Response sent to department staff; task returned to In Progress.');
              }}
            >
              <Label htmlFor="coord-task-respond">
                Answer Department Information Request
              </Label>
              <Textarea
                id="coord-task-respond"
                required
                rows={3}
                placeholder="Provide the clarification requested by the department…"
                value={responseMsg}
                onChange={(e) => setResponseMsg(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={busy}>
                Send Answer & Resume Task
              </Button>
            </form>
          )}

          {/* Edit Task */}
          {isOwner && caseEditable && !isResolved && (
            <form
              className="space-y-3 rounded-lg border p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await tasksService.edit(task.id, {
                    title: title.trim(),
                    instructions: instructions.trim(),
                    priority,
                    ...(dueAt ? { dueAt: new Date(dueAt).toISOString() } : {}),
                  });
                }, 'Task details updated.');
              }}
            >
              <p className="text-sm font-semibold">Edit Task Details</p>
              <div className="space-y-1.5">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-instructions">Instructions</Label>
                <Textarea
                  id="edit-instructions"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-priority">Priority</Label>
                  <Select
                    id="edit-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {formatEnumLabel(p)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-due">Due Date (future)</Label>
                  <Input
                    id="edit-due"
                    type="datetime-local"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" size="sm" disabled={busy}>
                Save Changes
              </Button>
            </form>
          )}

          {/* Cancel / Waive / Reopen */}
          {isOwner && caseEditable && (!isResolved || task.status === 'COMPLETED') && (
            <div className="space-y-3 rounded-lg border p-4">
              <p className="text-sm font-semibold">
                {task.status === 'COMPLETED' ? 'Reopen Completed Task' : 'Cancel or Waive Task'}
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="task-action-reason">Reason *</Label>
                <Input
                  id="task-action-reason"
                  placeholder="Provide an audit reason for this status change…"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {!isResolved && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy || !reason.trim()}
                      onClick={() =>
                        void run(async () => {
                          await tasksService.cancel(task.id, reason.trim());
                          setReason('');
                        }, 'Task cancelled.')
                      }
                    >
                      Cancel Task
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy || !reason.trim()}
                      onClick={() =>
                        void run(async () => {
                          await tasksService.waive(task.id, reason.trim());
                          setReason('');
                        }, 'Task waived.')
                      }
                    >
                      Waive Task
                    </Button>
                  </>
                )}
                {task.status === 'COMPLETED' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || !reason.trim()}
                    onClick={() =>
                      void run(async () => {
                        await tasksService.reopen(task.id, reason.trim());
                        setReason('');
                      }, 'Completed task reopened to In Progress.')
                    }
                  >
                    Reopen Task
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-3 rounded-lg border p-4">
            <p className="text-sm font-semibold">Task Notes ({task.notes.length})</p>
            {task.notes.length === 0 ? (
              <p className="text-xs text-muted-foreground">No notes yet.</p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {task.notes.map((n) => (
                  <div key={n.id} className="rounded bg-muted/40 p-2.5 text-xs">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="font-semibold">{n.authorName}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {formatEnumLabel(n.visibility)}
                      </Badge>
                    </div>
                    <p>{n.content}</p>
                  </div>
                ))}
              </div>
            )}

            {isOwner && caseEditable && (
              <form
                className="space-y-2 border-t pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!noteContent.trim()) return;
                  void run(async () => {
                    await tasksService.addNote(task.id, noteContent.trim(), noteVisibility);
                    setNoteContent('');
                  }, 'Note added.');
                }}
              >
                <Select
                  aria-label="Note visibility"
                  value={noteVisibility}
                  onChange={(e) => setNoteVisibility(e.target.value as NoteVisibility)}
                >
                  {NOTE_VISIBILITIES.map((v) => (
                    <option key={v} value={v}>
                      {formatEnumLabel(v)}
                    </option>
                  ))}
                </Select>
                <Textarea
                  rows={2}
                  required
                  placeholder="Write a task note…"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={busy}>
                  Add Note
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
