import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import type { SchemaIndex } from './schema-fetch';
import {
  EnumFileSchema,
  KindsFileSchema,
  KNOWN_ENUM_KINDS,
  KNOWN_METAFILE_TYPES,
  KNOWN_NOTE_KINDS,
  KNOWN_REFERENCE_KINDS,
  MetafilesFileSchema,
  SetFileSchema,
  TagFileSchema,
  TypesFileSchema,
  type EnumFile,
  type KindEntry,
  type MetafileEntry,
  type ScannedDirectory,
  type SetFile,
  type TagEntry,
  type TypeEntry,
} from './xml-types';

export type XmlSchema = {
  version: string;
  types: TypeEntry[];
  tagFiles: { typeName: string; file: string; tags: TagEntry[] }[];
  enums: EnumFile[];
  sets: SetFile[];
  kinds: KindEntry[];
  metafiles: MetafileEntry[];
  scannedDirectories: ScannedDirectory[];
};

export type TagOwner = { typeName: string; spelling: string; entry: TagEntry; file: string; line: number };
export type TagGroup = { key: string; canonical: string; owners: TagOwner[] };
export type TagRef = { typeName: string; tag: string };

const BOM = '﻿';
const byEn = (a: string, b: string) => a.localeCompare(b, 'en');

/** 1-based source line of each loaded tag entry, for the GitHub link. Hand-built entries have none. */
const entryLines = new WeakMap<TagEntry, number>();

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tagLineMatcher(tag: string): RegExp {
  return new RegExp(`^\\s*-\\s+tag:\\s*(["']?)${escapeRegExp(tag)}\\1\\s*(#.*)?$`);
}

/** Lines of `text` split on LF or CRLF, without a leading BOM. */
function sourceLines(text: string): string[] {
  return (text.startsWith(BOM) ? text.slice(1) : text).split(/\r?\n/);
}

/** 1-based line of `- tag: <name>` in the YAML file at `file`; 0 when the file has no such entry. */
export function tagLine(file: string, tag: string): number {
  const matcher = tagLineMatcher(tag);
  const index = sourceLines(readFileSync(file, 'utf8')).findIndex((l) => matcher.test(l));
  return index + 1;
}

/** Lines for tags listed in file order; a tag repeated in one file gets its own later line. */
function tagLinesInOrder(text: string, tags: string[]): number[] {
  const lines = sourceLines(text);
  let cursor = 0;
  return tags.map((tag) => {
    const matcher = tagLineMatcher(tag);
    for (let i = cursor; i < lines.length; i++) {
      if (matcher.test(lines[i])) {
        cursor = i + 1;
        return i + 1;
      }
    }
    return 0;
  });
}

function entryLabel(item: unknown): string | undefined {
  if (typeof item !== 'object' || item === null) return undefined;
  const record = item as Record<string, unknown>;
  for (const key of ['tag', 'typeName', 'kind', 'name', 'path']) {
    if (typeof record[key] === 'string') return `${key === 'typeName' ? 'type' : key} '${record[key]}'`;
  }
  return undefined;
}

/** Names of keys in `data` that `schema` does not declare, with the entry they sit in. */
function collectUnknownKeys(
  schema: z.ZodType,
  data: unknown,
  where: string,
  report: (where: string, key: string) => void,
): void {
  const def = (schema as unknown as { def: { type: string; innerType?: z.ZodType; element?: z.ZodType } }).def;
  if (def.type === 'optional' && def.innerType) return collectUnknownKeys(def.innerType, data, where, report);
  if (def.type === 'array' && def.element && Array.isArray(data)) {
    for (const item of data) {
      // Entries directly under the file root are named by their identifying field.
      const id = /^\.\w+$/.test(where) ? entryLabel(item) : undefined;
      collectUnknownKeys(def.element, item, id ?? where, report);
    }
    return;
  }
  if (def.type !== 'object' || typeof data !== 'object' || data === null) return;
  const shape = (schema as z.ZodObject).shape as Record<string, z.ZodType>;
  const record = data as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!(key in shape)) report(where, key);
  }
  for (const key of Object.keys(shape)) {
    if (key in record) collectUnknownKeys(shape[key], record[key], `${where}.${key}`, report);
  }
}

type Warn = (msg: string) => void;

/** Reads, de-BOMs and parses one YAML file; syntax errors and shape errors name the file. */
async function readYaml<S extends z.ZodType>(root: string, rel: string, schema: S, warn: Warn): Promise<{ data: z.output<S>; text: string }> {
  const text = await readFile(join(root, rel), 'utf8');
  let raw: unknown;
  try {
    raw = parse(text.startsWith(BOM) ? text.slice(1) : text);
  } catch (e) {
    throw new Error(`${rel}: invalid YAML: ${(e as Error).message}`);
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw new Error(`${rel}: unexpected structure: ${z.prettifyError(result.error)}`);
  collectUnknownKeys(schema, raw, '', (where, key) => {
    warn(`${rel}${where ? `: ${where.replace(/^\./, '')}` : ''}: unknown key '${key}'`);
  });
  return { data: result.data, text };
}

function checkNotes(rel: string, label: string, notes: { kind: string }[] | undefined, warn: Warn): void {
  for (const note of notes ?? []) {
    if (!(KNOWN_NOTE_KINDS as readonly string[]).includes(note.kind)) {
      warn(`${rel}: ${label}: unknown note kind '${note.kind}'`);
    }
  }
}

function checkReferenceKind(rel: string, label: string, kind: string | undefined, warn: Warn): void {
  if (kind === undefined) return;
  if (!KNOWN_REFERENCE_KINDS.some((k) => k.toLowerCase() === kind.toLowerCase())) {
    warn(`${rel}: ${label}: unknown referenceKind '${kind}'`);
  }
}

function checkTag(rel: string, tag: TagEntry, warn: Warn): void {
  const label = `tag '${tag.tag}'`;
  checkReferenceKind(rel, label, tag.referenceKind, warn);
  for (const slot of tag.slots ?? []) checkReferenceKind(rel, `${label} slot '${slot.label}'`, slot.referenceKind, warn);
  checkNotes(rel, label, tag.notes, warn);
}

function checkEnum(rel: string, e: EnumFile, warn: Warn): void {
  const label = `enum '${e.name}'`;
  if (e.kind !== undefined && !(KNOWN_ENUM_KINDS as readonly string[]).includes(e.kind)) {
    warn(`${rel}: ${label}: unknown kind '${e.kind}'`);
  }
  checkNotes(rel, label, e.notes, warn);
  for (const v of e.values ?? []) {
    checkNotes(rel, `${label} value '${v.name}'`, v.notes, warn);
    for (const p of v.params ?? []) checkReferenceKind(rel, `${label} value '${v.name}' param`, p.referenceKind, warn);
  }
}

export async function loadXmlSchema(eawDir: string, warn: Warn): Promise<XmlSchema> {
  const index = JSON.parse((await readFile(join(eawDir, '_index.json'), 'utf8')).replace(BOM, '')) as SchemaIndex;
  const schema: XmlSchema = {
    version: index.schemaVersion,
    types: [],
    tagFiles: [],
    enums: [],
    sets: [],
    kinds: [],
    metafiles: [],
    scannedDirectories: [],
  };

  for (const rel of index.types) {
    const { data } = await readYaml(eawDir, rel, TypesFileSchema, warn);
    for (const t of data.types) checkNotes(rel, `type '${t.typeName}'`, t.notes, warn);
    schema.types.push(...data.types);
  }
  for (const rel of index.kinds) {
    const { data } = await readYaml(eawDir, rel, KindsFileSchema, warn);
    for (const k of data.kinds) checkNotes(rel, `kind '${k.kind}'`, k.notes, warn);
    schema.kinds.push(...data.kinds);
  }
  for (const rel of index.tags) {
    const { data, text } = await readYaml(eawDir, rel, TagFileSchema, warn);
    const lines = tagLinesInOrder(text, data.tags.map((t) => t.tag));
    data.tags.forEach((t, i) => {
      checkTag(rel, t, warn);
      entryLines.set(t, lines[i]);
    });
    schema.tagFiles.push({ typeName: basename(rel).replace(/\.yaml$/, ''), file: rel, tags: data.tags });
  }
  for (const rel of index.enums) {
    const { data } = await readYaml(eawDir, rel, EnumFileSchema, warn);
    checkEnum(rel, data, warn);
    schema.enums.push(data);
  }
  for (const rel of index.hardcoded) {
    const { data } = await readYaml(eawDir, rel, SetFileSchema, warn);
    checkNotes(rel, `set '${data.name}'`, data.notes, warn);
    schema.sets.push(data);
  }
  for (const rel of index.meta) {
    const { data } = await readYaml(eawDir, rel, MetafilesFileSchema, warn);
    for (const m of data.metafiles ?? []) {
      if (!(KNOWN_METAFILE_TYPES as readonly string[]).includes(m.metaFileType)) {
        warn(`${rel}: metafile '${m.path}': unknown metaFileType '${m.metaFileType}'`);
      }
      checkNotes(rel, `metafile '${m.path}'`, m.notes, warn);
    }
    schema.metafiles.push(...(data.metafiles ?? []));
    schema.scannedDirectories.push(...(data.scannedDirectories ?? []));
  }
  return schema;
}

/**
 * Tag entries grouped by lower-cased name, one owner per type and spelling: an entry a tag file
 * lists again under the same spelling is dropped (the first wins) with a warning naming the file.
 */
export function groupTagsByName(schema: XmlSchema, warn: (message: string) => void = () => {}): TagGroup[] {
  const groups = new Map<string, TagOwner[]>();
  for (const file of schema.tagFiles) {
    const seen = new Set<string>();
    for (const entry of file.tags) {
      if (seen.has(entry.tag)) {
        warn(`${file.file}: tag ${entry.tag} is listed more than once; keeping the first entry`);
        continue;
      }
      seen.add(entry.tag);
      const key = entry.tag.toLowerCase();
      const owner: TagOwner = {
        typeName: file.typeName,
        spelling: entry.tag,
        entry,
        file: file.file,
        line: entryLines.get(entry) ?? 0,
      };
      const owners = groups.get(key);
      if (owners) owners.push(owner);
      else groups.set(key, [owner]);
    }
  }
  return [...groups.entries()]
    .map(([key, owners]) => {
      owners.sort((a, b) => byEn(a.typeName, b.typeName));
      return { key, canonical: canonicalSpelling(owners), owners };
    })
    .sort((a, b) => byEn(a.key, b.key));
}

/** The spelling most owners use; a tie goes to the spelling first in code-point order (`Width` before `width`). */
function canonicalSpelling(owners: TagOwner[]): string {
  const counts = new Map<string, number>();
  for (const o of owners) counts.set(o.spelling, (counts.get(o.spelling) ?? 0) + 1);
  return [...counts.entries()].sort(([a, na], [b, nb]) => nb - na || (a < b ? -1 : a > b ? 1 : 0))[0][0];
}

function tagsWhere(schema: XmlSchema, predicate: (t: TagEntry) => boolean): TagRef[] {
  return schema.tagFiles.flatMap((f) => f.tags.filter(predicate).map((t) => ({ typeName: f.typeName, tag: t.tag })));
}

/** Every tag whose `referenceType` equals the name (case-sensitive). */
export function referencedBy(schema: XmlSchema, typeOrKind: string): TagRef[] {
  return tagsWhere(schema, (t) => t.referenceType === typeOrKind);
}

export function tagsUsingEnum(schema: XmlSchema, enumName: string): TagRef[] {
  return tagsWhere(schema, (t) => t.enumName === enumName);
}

/** Tags with `referenceKind: hardcodedSet` whose `referenceType` names the set. */
export function tagsUsingSet(schema: XmlSchema, setName: string): TagRef[] {
  return tagsWhere(schema, (t) => t.referenceKind?.toLowerCase() === 'hardcodedset' && t.referenceType === setName);
}

export function tagsWithValidationId(schema: XmlSchema, id: string): TagRef[] {
  return tagsWhere(schema, (t) => t.validationOverride?.validationId === id);
}
