'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Send } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import { lookupsService } from '@/services/lookups.service';
import type { LookupOption, StudentCaseDto } from '@/types';

export function NewCaseForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPreviousCaseId = searchParams.get('previousCaseId') ?? '';

  const [categories, setCategories] = useState<LookupOption[]>([]);
  const [closedCases, setClosedCases] = useState<StudentCaseDto[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(true);

  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [preferredContactMethod, setPreferredContactMethod] = useState('Email');
  const [previousCaseId, setPreviousCaseId] = useState(initialPreviousCaseId);
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [cats, closed] = await Promise.all([
          lookupsService.getSupportCategories(),
          casesService.listMine({ status: 'CLOSED', page: 1, limit: 50 }),
        ]);
        if (active) {
          setCategories(cats);
          setClosedCases(closed.items);
        }
      } catch (err) {
        if (active) setError(formatApiError(err, 'Unable to load support categories.'));
      } finally {
        if (active) setLoadingLookups(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (summary.trim().length < 5) {
      setError('Please enter a brief summary of at least 5 characters.');
      return;
    }
    if (selectedCategories.length === 0) {
      setError('Please select at least one support category.');
      return;
    }
    if (!consent) {
      setError('You must confirm consent before submitting a support request.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await casesService.create({
        summary: summary.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        categoryIds: selectedCategories,
        ...(preferredContactMethod ? { preferredContactMethod } : {}),
        consent: true,
        ...(previousCaseId ? { previousCaseId } : {}),
      });
      router.push(`/student/cases/${created.id}`);
    } catch (err) {
      setError(formatApiError(err, 'Failed to submit support request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="New Support Request"
      subtitle="Describe what you need once — a coordinator will connect the right departments"
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href="/student">
            <ArrowLeft className="h-4 w-4" />
            Back to Cases
          </Link>
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Submit a CampusCare Case</CardTitle>
            <CardDescription>
              Your request creates a single parent case managed by one dedicated coordinator.
              Sensitive wellbeing details are strictly protected from general departments.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && <Alert variant="destructive">{error}</Alert>}

              <div className="space-y-1.5">
                <Label htmlFor="summary">Short Summary *</Label>
                <Input
                  id="summary"
                  required
                  minLength={5}
                  maxLength={500}
                  placeholder="e.g. Need exam accommodation and emergency tuition support"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">{summary.length} / 500 characters</p>
              </div>

              <div className="space-y-2">
                <Label>Support Categories * (select 1 to 6)</Label>
                {loadingLookups ? (
                  <p className="text-xs text-muted-foreground">Loading categories…</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {categories.map((cat) => {
                      const checked = selectedCategories.includes(cat.id);
                      return (
                        <label
                          key={cat.id}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                            checked
                              ? 'border-primary bg-accent/60 font-medium text-foreground'
                              : 'border-border hover:bg-muted/40'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-primary"
                            checked={checked}
                            onChange={() => toggleCategory(cat.id)}
                          />
                          <span>{cat.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Additional Details (Optional)</Label>
                <Textarea
                  id="description"
                  rows={5}
                  maxLength={5000}
                  placeholder="Share context, timelines, or any constraints that will help your coordinator route your support."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contact">Preferred Contact Method</Label>
                  <Select
                    id="contact"
                    value={preferredContactMethod}
                    onChange={(e) => setPreferredContactMethod(e.target.value)}
                  >
                    <option value="Email">University Email</option>
                    <option value="Phone">Phone Call</option>
                    <option value="In-person">In-Person Appointment</option>
                    <option value="Portal">CampusCare Portal Messages</option>
                  </Select>
                </div>

                {closedCases.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="previousCase">Link to Previous Closed Case (Optional)</Label>
                    <Select
                      id="previousCase"
                      value={previousCaseId}
                      onChange={(e) => setPreviousCaseId(e.target.value)}
                    >
                      <option value="">None — brand new request</option>
                      {closedCases.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.caseNumber} — {c.summary.slice(0, 48)}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>

              <div className="rounded-lg border bg-muted/30 p-4">
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-primary"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    required
                  />
                  <span className="leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">Coordination Consent:</strong> I consent to
                    CampusCare assigning a support coordinator and sharing relevant case context
                    strictly with university departments needed to resolve my request. Sensitive
                    counselling details remain isolated.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button asChild type="button" variant="outline">
                  <Link href="/student">Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting}>
                  <Send className="h-4 w-4" />
                  {submitting ? 'Submitting…' : 'Submit Support Request'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
