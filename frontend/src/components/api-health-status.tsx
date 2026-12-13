'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/lib/env';
import { fetchApiHealth, fetchApiReady } from '@/services/api';
import type { HealthStatus } from '@/types';

type ConnectionState =
  | { kind: 'loading' }
  | { kind: 'connected'; health: HealthStatus; dbReady: boolean }
  | { kind: 'offline'; message: string };

export function ApiHealthStatus() {
  const [state, setState] = useState<ConnectionState>({ kind: 'loading' });

  const checkHealth = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const [health, readyResult] = await Promise.all([
        fetchApiHealth(),
        fetchApiReady()
          .then(() => true)
          .catch(() => false),
      ]);
      setState({ kind: 'connected', health, dbReady: readyResult });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach backend API';
      setState({ kind: 'offline', message });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">Backend API</span>
          {state.kind === 'loading' && <Badge variant="secondary">Checking...</Badge>}
          {state.kind === 'connected' && <Badge variant="default">Connected</Badge>}
          {state.kind === 'offline' && <Badge variant="destructive">Offline</Badge>}
          {state.kind === 'connected' && (
            <Badge variant={state.dbReady ? 'default' : 'outline'}>
              {state.dbReady ? 'DB Ready' : 'DB Disconnected'}
            </Badge>
          )}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void checkHealth()}>
          Re-check
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Configured base URL: <code className="font-mono">{clientEnv.NEXT_PUBLIC_API_URL}</code>{' '}
        (<code className="font-mono">/health</code> &amp; <code className="font-mono">/ready</code>)
      </p>

      {state.kind === 'connected' && (
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span>
            Service: <strong className="text-foreground">{state.health.service}</strong>
          </span>
          <span>
            Database:{' '}
            <strong className="text-foreground">
              {state.dbReady ? 'ready (connected)' : state.health.database}
            </strong>
          </span>
          <span>
            Environment: <strong className="text-foreground">{state.health.environment}</strong>
          </span>
        </div>
      )}

      {state.kind === 'offline' && (
        <p className="text-xs text-destructive">
          {state.message}. Start the backend server with{' '}
          <code className="font-mono">npm run dev:backend</code>.
        </p>
      )}
    </div>
  );
}
