import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';

const dir = join(import.meta.dirname, '..', '.github', 'workflows');
const files = readdirSync(dir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));

describe('workflows', () => {
  test('there are workflows to check', () => expect(files.length).toBeGreaterThan(0));

  for (const file of files) {
    test(`${file}: every job step has uses or run as a key`, () => {
      const workflow = parse(readFileSync(join(dir, file), 'utf8'));
      const jobs = Object.entries((workflow.jobs ?? {}) as Record<string, { steps?: Record<string, unknown>[] }>);
      expect(jobs.length).toBeGreaterThan(0);
      for (const [job, def] of jobs) {
        for (const [i, step] of (def.steps ?? []).entries()) {
          // A key glued to its value (`run:git ...`) leaves neither key, or a key named `run:git ...`.
          expect('uses' in step || 'run' in step, `${file} job ${job} step ${i + 1}: ${JSON.stringify(step)}`).toBe(true);
        }
      }
    });
  }
});
