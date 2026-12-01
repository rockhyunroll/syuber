import { expect, test } from 'vitest';
import { snapTime } from './format';

test('snapTime rounds minutes up to the next 10 and carries the hour', () => {
  expect(snapTime('14:37')).toBe('14:40');
  expect(snapTime('14:40')).toBe('14:40');
  expect(snapTime('14:51')).toBe('15:00');
  expect(snapTime('00:00')).toBe('00:00');
});

test('snapTime caps at 23:50', () => {
  expect(snapTime('23:51')).toBe('23:50');
});
