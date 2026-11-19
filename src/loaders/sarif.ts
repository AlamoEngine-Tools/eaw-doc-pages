import { readFile } from 'node:fs/promises';

export type DiagnosticLevel = 'error' | 'warning' | 'note' | 'none';

export type DiagnosticRule = {
  id: string;
  name: string;
  /** The group's name; undefined when the catalogue names none and the number is unknown (the page names it). */
  group?: string;
  groupNumber: number;
  number: number;
  shortDescription?: string;
  fullDescription?: string;
  helpUri?: string;
  level?: DiagnosticLevel;
  validationId?: string;
  tags: string[];
  elements: string[];
  retired: boolean;
};

export const GROUP_NAMES: Record<number, string> = {
  1: 'References',
  2: 'Enums',
  3: 'Values',
  4: 'Assets',
  5: 'Localisation',
  6: 'Structure',
  7: 'CrossTag',
  8: 'Variants',
  9: 'Story',
  10: 'Symbols',
  11: 'Engine',
  12: 'Syntax',
  13: 'XmlStrictness',
  14: 'Suppression',
  15: 'Preview',
  16: 'LuaAnalyzer',
};

const ID_PATTERN = /^aetswg-(\d{3})-(\d{4})$/;
const LEVELS: readonly string[] = ['error', 'warning', 'note', 'none'];

type Json = Record<string, unknown>;

function obj(v: unknown): Json | undefined {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : undefined;
}

/** A non-empty string, else undefined. */
function str(v: unknown): string | undefined {
  return typeof v === 'string' && v !== '' ? v : undefined;
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

export async function loadDiagnostics(
  file: string,
  warn: (msg: string) => void,
): Promise<{ toolVersion?: string; rules: DiagnosticRule[] }> {
  let doc: unknown;
  try {
    doc = JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file}: cannot read SARIF file: ${(e as Error).message}`);
  }
  const runs = obj(doc)?.runs;
  const driver = obj(obj(Array.isArray(runs) ? runs[0] : undefined)?.tool)?.driver;
  const rawRules = obj(driver)?.rules;
  if (!obj(driver) || !Array.isArray(rawRules)) {
    throw new Error(`${file}: not a SARIF catalogue (expected runs[0].tool.driver.rules)`);
  }

  const rules: DiagnosticRule[] = [];
  for (const raw of rawRules) {
    const r = obj(raw);
    const id = str(r?.id);
    const m = id ? ID_PATTERN.exec(id) : null;
    if (!r || !id || !m) {
      warn(`${file}: skipping rule with malformed id ${JSON.stringify(r?.id)}`);
      continue;
    }
    const groupNumber = Number(m[1]);
    const props = obj(r.properties) ?? {};
    const group = str(props.group) ?? GROUP_NAMES[groupNumber];
    if (!group) warn(`${file}: ${id}: unknown group number ${groupNumber}`);
    const rawLevel = obj(r.defaultConfiguration)?.level;
    let level: DiagnosticLevel | undefined;
    if (rawLevel !== undefined) {
      if (typeof rawLevel === 'string' && LEVELS.includes(rawLevel)) level = rawLevel as DiagnosticLevel;
      else warn(`${file}: ${id}: dropping unknown level ${JSON.stringify(rawLevel)}`);
    }
    const rule: DiagnosticRule = {
      id,
      name: str(r.name) ?? id,
      groupNumber,
      number: Number(m[2]),
      tags: strings(props.tags),
      elements: strings(props.elements),
      retired: props.retired === true,
    };
    const short = str(obj(r.shortDescription)?.text);
    const full = str(obj(r.fullDescription)?.text);
    const helpUri = str(r.helpUri);
    const validationId = str(props.validationId);
    if (group) rule.group = group;
    if (short) rule.shortDescription = short;
    if (full) rule.fullDescription = full;
    if (helpUri) rule.helpUri = helpUri;
    if (level) rule.level = level;
    if (validationId) rule.validationId = validationId;
    rules.push(rule);
  }
  return { toolVersion: str(obj(driver)?.version), rules };
}

export function groupRules(
  rules: DiagnosticRule[],
): { group?: string; groupNumber: number; rules: DiagnosticRule[] }[] {
  const byNumber = new Map<number, { group?: string; groupNumber: number; rules: DiagnosticRule[] }>();
  for (const r of rules) {
    let g = byNumber.get(r.groupNumber);
    if (!g) byNumber.set(r.groupNumber, (g = { group: r.group, groupNumber: r.groupNumber, rules: [] }));
    g.rules.push(r);
  }
  return [...byNumber.values()]
    .sort((a, b) => a.groupNumber - b.groupNumber)
    .map((g) => ({ ...g, rules: g.rules.sort((a, b) => a.number - b.number) }));
}

/** Matches an XML element name (`combat_bonus_ability`) to a type name, ignoring `_` and case. */
export function matchElementToType(element: string, typeNames: string[]): string | undefined {
  const key = element.replace(/_/g, '').toLowerCase();
  return typeNames.find((t) => t.toLowerCase() === key);
}
