import { subject } from '@casl/ability';
import { describe, expect, it } from 'vitest';
import { defineBusinessAbility } from './ability.js';

describe('API business ability', () => {
  it('limits current-user reads to the authenticated user without blanket ticket grants', () => {
    const ability = defineBusinessAbility({ id: 'agent-123', role: 'agent' });

    expect(ability.can('read', subject('CurrentUser', { id: 'agent-123' }))).toBe(true);
    expect(ability.can('read', subject('CurrentUser', { id: 'other-user' }))).toBe(false);
    expect(ability.can('read', 'Ticket')).toBe(false);
  });
});
