import { describe, expect, it } from 'vitest';
import { createPlayer } from '../setup';
import { formatDeathAlert, getDeadChatSenderLabel } from '../display';

describe('getDeadChatSenderLabel', () => {
  it('always labels a Medium with their name and role', () => {
    const medium = createPlayer('medium', 'Alice');
    medium.roleId = 'MEDIUM';
    expect(getDeadChatSenderLabel(medium)).toBe('Alice (Medium)');

    medium.alive = false;
    expect(getDeadChatSenderLabel(medium)).toBe('Alice (Medium)');
  });

  it('labels other dead players as Spirit', () => {
    const doctor = createPlayer('doctor', 'Bob');
    doctor.roleId = 'DOCTOR';
    doctor.alive = false;
    expect(getDeadChatSenderLabel(doctor)).toBe('Spirit');
  });
});

describe('formatDeathAlert', () => {
  it('uses the requested poison and vigilante suicide wording', () => {
    expect(formatDeathAlert('Alice', 'Doctor', 'Poisoned')).toBe('Alice (Doctor) died due to poison.');
    expect(formatDeathAlert('Bob', 'Vigilante', 'Suicide (guilt)')).toBe(
      "Bob (Vigilante) couldn't live with their mistake...",
    );
  });

  it('keeps the standard wording for other deaths', () => {
    expect(formatDeathAlert('Cara', 'Mayor', 'Killed by the Mafia')).toBe(
      'Cara (Mayor) was Killed by the Mafia.',
    );
  });
});
