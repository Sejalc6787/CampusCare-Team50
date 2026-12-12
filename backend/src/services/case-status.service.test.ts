import { describe, expect, it } from 'vitest';
import { assertCaseTransition } from './case-status.service';

describe('case transition rules', () => {
  it.each([
    ['SUBMITTED', 'UNDER_REVIEW'],
    ['UNDER_REVIEW', 'WAITING_FOR_STUDENT'],
    ['WAITING_FOR_STUDENT', 'UNDER_REVIEW'],
    ['ASSIGNED', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'READY_TO_CLOSE'],
    ['READY_TO_CLOSE', 'CLOSED'],
    ['CLOSED', 'REOPENED'],
  ] as const)('%s can transition to %s', (from, to) => {
    expect(() => assertCaseTransition(from, to)).not.toThrow();
  });

  it.each([
    ['SUBMITTED', 'CLOSED'],
    ['REJECTED', 'UNDER_REVIEW'],
    ['CLOSED', 'ASSIGNED'],
  ] as const)('%s cannot transition to %s', (from, to) => {
    expect(() => assertCaseTransition(from, to)).toThrowError('Cannot change case');
  });
});
