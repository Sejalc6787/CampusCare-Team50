'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, FilePlus2, MessageSquare, RefreshCw, Send } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Textarea } from '@/components/ui/textarea';
import { Timeline } from '@/components/ui/timeline';
import { formatDateTime, formatEnumLabel } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import type { StudentCaseDto } from '@/types';

export function StudentCaseDetail({ caseId }: { caseId: string }) {
  const [caseData, setCaseData] = useState<StudentCaseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [followUpMessage, setFollowUpMessage] = useState('');
  const [sendingFollowUp, setSendingFollowUp] = useState(false);

  const loadCase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await casesService.getStudentCase(caseId);
      setCaseData(data);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load case details.'));
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void loadCase();
  }, [loadCase]);

  const handleRespond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyBody.trim()) return;
    setSendingReply(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await casesService.studentRespond(caseId, replyBody.trim());
      setCaseData(updated);
      setReplyBody('');
      setSuccessMsg('Your response has been sent to your coordinator.');
    } catch (err) {
      setError(formatApiError(err, 'Unable to send response.'));
    } finally {
      setSendingReply(false);
    }
  };

  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpMessage.trim()) return;
    setSendingFollowUp(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await casesService.createFollowUp(caseId, followUpMessage.trim());
      setFollowUpMessage('');
      setSuccessMsg('Your follow-up has been submitted and your coordinator has been notified.');
      await loadCase();
    } catch (err) {
      setError(formatApiError(err, 'Unable to submit follow-up.'));
    } finally {
      setSendingFollowUp(false);
    }
  };

  return (
    <AppShell
      title={caseData ? `${caseData.caseNumber}` : 'Case Details'}
      subtitle={caseData?.summary ?? 'Unified support case tracker'}
      actions={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh case"
            onClick={() => void loadCase()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/student">
              <ArrowLeft className="h-4 w-4" />
              My Cases
            </Link>
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : !caseData ? (
        <Alert variant="destructive">{error ?? 'Case not found.'}</Alert>
      ) : (
        <div className="space-y-6">
          {error && <Alert variant="destructive">{error}</Alert>}
          {successMsg && <Alert variant="success">{successMsg}</Alert>}

          {caseData.status === 'WAITING_FOR_STUDENT' && (
            <Alert variant="warning">
              <strong>Action needed from you:</strong> Your coordinator requested additional
              information. Review the message thread below and send your reply to move this case
              forward.
            </Alert>
          )}

          {caseData.status === 'REJECTED' && caseData.rejectionReason && (
            <Alert variant="destructive">
              <strong>Case Decision:</strong> {caseData.rejectionReason}
            </Alert>
          )}

          {caseData.status === 'CLOSED' && caseData.closingSummary && (
            <Alert variant="success" className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Closing Summary:</strong> {caseData.closingSummary}
              </div>
            </Alert>
          )}

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-primary">
                        {caseData.caseNumber}
                      </span>
                      <StatusBadge status={caseData.status} label={caseData.statusLabel} />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      Submitted {formatDateTime(caseData.submittedAt ?? caseData.createdAt)}
                    </span>
                  </div>
                  <CardTitle className="pt-1 text-lg">{caseData.summary}</CardTitle>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {caseData.categories.map((cat) => (
                      <Badge key={cat.id} variant="secondary">
                        {cat.name}
                      </Badge>
                    ))}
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

              {/* Department Support Progress */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Department Progress</CardTitle>
                  <CardDescription>
                    Live high-level progress from each university department supporting your case.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {caseData.tasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Your coordinator is currently reviewing your request and will engage relevant
                      departments shortly.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {caseData.tasks.map((task, idx) => (
                        <div
                          key={`${task.department}-${idx}`}
                          className="flex items-center justify-between rounded-lg border px-4 py-3"
                        >
                          <span className="text-sm font-medium text-foreground">
                            {task.department}
                          </span>
                          <StatusBadge status={task.status} label={formatEnumLabel(task.status)} />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Messages & Student Response */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquare className="h-4 w-4" />
                    Messages with Coordinator
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {caseData.messages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No messages yet. Coordinator updates and questions will appear here.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {caseData.messages.map((msg, idx) => (
                        <div
                          key={`${msg.createdAt}-${idx}`}
                          className={`rounded-lg border p-3.5 text-sm ${
                            msg.type === 'REPLY'
                              ? 'ml-6 border-primary/20 bg-accent/40'
                              : msg.type === 'INFO_REQUEST'
                                ? 'border-amber-200 bg-amber-50/60'
                                : 'bg-muted/30'
                          }`}
                        >
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-foreground">
                              {msg.senderName}{' '}
                              <span className="font-normal text-muted-foreground">
                                ({formatEnumLabel(msg.type)})
                              </span>
                            </span>
                            <span className="text-muted-foreground">
                              {formatDateTime(msg.createdAt)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap text-foreground">{msg.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {caseData.status === 'WAITING_FOR_STUDENT' && (
                    <form onSubmit={handleRespond} className="space-y-3 border-t pt-4">
                      <Label htmlFor="student-reply">Your Response</Label>
                      <Textarea
                        id="student-reply"
                        required
                        rows={3}
                        placeholder="Provide the information requested by your coordinator…"
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                      />
                      <div className="flex justify-end">
                        <Button type="submit" disabled={sendingReply}>
                          <Send className="h-4 w-4" />
                          {sendingReply ? 'Sending…' : 'Send Response'}
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>

              {/* Follow-Up Section on Closed Cases */}
              {caseData.status === 'CLOSED' && (
                <Card>
                  <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="text-base">Post-Closure Follow-Up</CardTitle>
                      <CardDescription>
                        Need additional help related to this closed case? Send a follow-up or open a
                        linked new request.
                      </CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/student/new?previousCaseId=${caseData.id}`}>
                        <FilePlus2 className="h-4 w-4" />
                        Open Linked New Case
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {caseData.followUps.length > 0 && (
                      <div className="space-y-2">
                        {caseData.followUps.map((fu) => (
                          <div key={fu.id} className="rounded-lg border bg-muted/20 p-3 text-sm">
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <StatusBadge status={fu.status} />
                              <span className="text-xs text-muted-foreground">
                                {formatDateTime(fu.createdAt)}
                              </span>
                            </div>
                            <p className="text-foreground">{fu.message}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleFollowUp} className="space-y-3">
                      <Label htmlFor="follow-up-msg">Submit a Follow-Up Message</Label>
                      <Textarea
                        id="follow-up-msg"
                        required
                        rows={3}
                        placeholder="Explain what follow-up support you need…"
                        value={followUpMessage}
                        onChange={(e) => setFollowUpMessage(e.target.value)}
                      />
                      <div className="flex justify-end">
                        <Button type="submit" disabled={sendingFollowUp}>
                          <Send className="h-4 w-4" />
                          {sendingFollowUp ? 'Submitting…' : 'Submit Follow-Up'}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right sidebar: Coordinator info + Timeline */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Case Coordinator</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  {caseData.coordinator ? (
                    <p className="font-medium text-foreground">{caseData.coordinator.name}</p>
                  ) : (
                    <p className="text-muted-foreground">
                      Awaiting assignment to a support coordinator.
                    </p>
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
        </div>
      )}
    </AppShell>
  );
}
