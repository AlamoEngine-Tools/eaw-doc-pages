import { expect, test, vi } from 'vitest';
import { renameIntoPlace } from '../src/loaders/schema-fetch';

const busy = (code: string) => Object.assign(new Error(`${code}: operation not permitted, rename`), { code });

test('a rename Windows refuses for a moment succeeds on a later attempt', async () => {
  const rename = vi.fn().mockRejectedValueOnce(busy('EPERM')).mockRejectedValueOnce(busy('EBUSY')).mockResolvedValueOnce(undefined);
  await renameIntoPlace('a.partial', 'a', [0, 0, 0], rename);
  expect(rename).toHaveBeenCalledTimes(3);
  expect(rename).toHaveBeenLastCalledWith('a.partial', 'a');
});

test('a rename still refused after the last wait copies instead', async () => {
  const rename = vi.fn().mockRejectedValue(busy('EACCES'));
  const copy = vi.fn().mockResolvedValue(undefined);
  await renameIntoPlace('a.partial', 'a', [0, 0], rename, copy);
  expect(rename).toHaveBeenCalledTimes(3);
  expect(copy).toHaveBeenCalledWith('a.partial', 'a');
});

test('a failing copy throws its error', async () => {
  const rename = vi.fn().mockRejectedValue(busy('EPERM'));
  const copy = vi.fn().mockRejectedValue(busy('ENOSPC'));
  await expect(renameIntoPlace('a.partial', 'a', [0], rename, copy)).rejects.toMatchObject({ code: 'ENOSPC' });
});

test('any other error fails at once', async () => {
  const rename = vi.fn().mockRejectedValue(busy('ENOENT'));
  await expect(renameIntoPlace('a.partial', 'a', [0, 0], rename)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(rename).toHaveBeenCalledTimes(1);
});
