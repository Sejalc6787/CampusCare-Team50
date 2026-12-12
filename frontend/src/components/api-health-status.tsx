'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/lib/env';
import { fetchApiHealth } from '@/services/api';
import type { HealthStatus } from '@/types';

type ConnectionState =
  | { kind: 'loading' }
  | { kind: 'connected'; health: HealthStatus }
  | { kind: 'offline'; message: string };

export function ApiHealthStatus() {
  const [state, setState] = useState<ConnectionState>({ kind: 'loading' });

  const checkHealth = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const health = await fetchApiHealth();
      setState({ kind: 'connected', health });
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
        <div className="flex items-center gap-2">
          <span className="font-medium">Backend API</span>
          {state.kind === 'loading' && <Badge variant="secondary">Checking...</Badge>}
          {state.kind === 'connected' && <Badge variant="default">Connected</Badge>}
          {state.kind === 'offline' && <Badge variant="destructive">Offline</Badge>}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void checkHealth()}>
          Re-check
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Configured endpoint: <code className="font-mono">{clientEnv.NEXT_PUBLIC_API_URL}/health</code>
      </p>

      {state.kind === 'connected' && (
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span>
            Service: <strong className="text-foreground">{state.health.service}</strong>
          </span>
          <span>
            Database:{' '}
            <strong className="text-foreground">{state.health.database}</strong>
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
