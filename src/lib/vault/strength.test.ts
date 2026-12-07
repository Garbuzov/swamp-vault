import { describe, expect, it } from 'vitest';
import { scorePassword } from './strength';

describe('scorePassword', () => {
  it('scores a common password low and a random one high', async () => {
    expect(await scorePassword('password')).toBeLessThanOrEqual(1);
    expect(await scorePassword('7rT!pQ2m$Vz9xL#4')).toBe(4);
  });
});
