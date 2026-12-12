import { describe, expect, it } from 'vitest';
import { assertTaskTransition } from './task-status.service';

describe('task transition rules', () => {
  it.each([
    ['PENDING', 'ASSIGNED'],
    ['ASSIGNED', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'WAITING_FOR_INFORMATION'],
    ['WAITING_FOR_INFORMATION', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'COMPLETED'],
    ['COMPLETED', 'IN_PROGRESS'],
    ['PENDING', 'CANCELLED'],
    ['ASSIGNED', 'WAIVED'],
  ] as const)('%s can transition to %s', (from, to) => {
    expect(() => assertTaskTransition(from, to)).not.toThrow();
  });

  it.each([
    ['PENDING', 'COMPLETED'],
    ['CANCELLED', 'IN_PROGRESS'],
    ['WAIVED', 'ASSIGNED'],
  ] as const)('%s cannot transition to %s', (from, to) => {
    expect(() => assertTaskTransition(from, to)).toThrowError('Cannot change task');
  });
});
