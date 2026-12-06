import { z } from 'zod';

/** Reference kinds the site knows how to render; compared case-insensitively. */
export const KNOWN_REFERENCE_KINDS = [
  'xmlObject',
  'enum',
  'textureFile',
  'localisationKey',
  'boneName',
  'modelFile',
  'workspaceFile',
  'mapFile',
  'audioFile',
  'unknown',
] as const;

export const KNOWN_NOTE_KINDS = ['BuggedInEngine', 'Deprecated', 'Untested', 'Remark', 'Since'] as const;

export const KNOWN_METAFILE_TYPES = ['directContent', 'fileRegistry', 'singleton', 'special'] as const;

export const KNOWN_ENUM_KINDS = ['dynamicXml', 'schemaFixed'] as const;

/** YAML may read `1.05` as a number; the schema treats such values as text. */
const text = z.union([z.string(), z.number(), z.boolean()]).transform(String);

const LocalisedTextSchema = z.looseObject({ en: z.string().optional() });
const NoteSchema = z.looseObject({
  kind: z.string(),
  text: LocalisedTextSchema.optional(),
  value: text.optional(),
});

/** Fields every documented entry shares. */
const documented = { description: LocalisedTextSchema.optional(), notes: z.array(NoteSchema).optional() };

const SlotSchema = z.looseObject({
  label: z.string(),
  referenceKind: z.string().optional(),
  referenceType: z.string().optional(),
  enumName: z.string().optional(),
});

export const TagEntrySchema = z.looseObject({
  tag: z.string(),
  type: z.string(),
  referenceKind: z.string().optional(),
  referenceType: z.string().optional(),
  enumName: z.string().optional(),
  allowedValues: z.array(text).optional(),
  semanticType: z.string().optional(),
  valueGroup: z.string().optional(),
  ...documented,
  multipleAllowed: z.boolean().optional(),
  caseSensitive: z.boolean().optional(),
  variantMode: z.string().optional(),
  repeatMode: z.string().optional(),
  validationOverride: z
    .looseObject({ validationId: z.string(), mode: z.string().optional(), order: z.string().optional() })
    .optional(),
  slots: z.array(SlotSchema).optional(),
});
export const TagFileSchema = z.looseObject({ tags: z.array(TagEntrySchema) });

export const TypeEntrySchema = z.looseObject({
  typeName: z.string(),
  nameTag: z.string().optional(),
  ...documented,
});
export const TypesFileSchema = z.looseObject({ types: z.array(TypeEntrySchema) });

const EnumParamSchema = z.looseObject({
  position: z.number().optional(),
  type: z.string().optional(),
  referenceKind: z.string().optional(),
  referenceType: z.string().optional(),
  enumName: z.string().optional(),
  optional: z.boolean().optional(),
  label: LocalisedTextSchema.optional(),
  ...documented,
});
export const EnumValueSchema = z.looseObject({
  name: z.string(),
  value: text.optional(),
  label: LocalisedTextSchema.optional(),
  ...documented,
  groups: z.array(z.string()).optional(),
  params: z.array(EnumParamSchema).optional(),
});
export const EnumFileSchema = z.looseObject({
  name: z.string(),
  kind: z.string().optional(),
  isBitfield: z.boolean().optional(),
  sourceFile: z.string().optional(),
  ...documented,
  values: z.array(EnumValueSchema).optional(),
});

/** `references.yaml`: names a `referenceType` gives that are neither a type nor a kind (StoryFlag). */
export const ReferenceTypeEntrySchema = z.looseObject({ name: z.string(), ...documented });
export const ReferenceFileSchema = z.looseObject({ referenceTypes: z.array(ReferenceTypeEntrySchema) });

export const KindEntrySchema = z.looseObject({
  kind: z.string(),
  behaviors: z.array(z.string()).optional(),
  flags: z.array(z.string()).optional(),
  memberOf: z.array(z.string()).optional(),
  ...documented,
});
export const KindsFileSchema = z.looseObject({ kinds: z.array(KindEntrySchema) });

export const MetafileEntrySchema = z.looseObject({
  path: z.string(),
  metaFileType: z.string(),
  types: z.array(z.string()).optional(),
  duplicateNames: z.string().optional(),
  ...documented,
});
export const ScannedDirectorySchema = z.looseObject({
  path: z.string(),
  types: z.array(z.string()).optional(),
  ...documented,
});
export const MetafilesFileSchema = z.looseObject({
  metafiles: z.array(MetafileEntrySchema).optional(),
  scannedDirectories: z.array(ScannedDirectorySchema).optional(),
});

export type LocalisedText = { en?: string };
export type Note = { kind: string; text?: LocalisedText; value?: string };
export type TagEntry = z.infer<typeof TagEntrySchema>;
export type TypeEntry = z.infer<typeof TypeEntrySchema>;
export type EnumValue = z.infer<typeof EnumValueSchema>;
export type EnumFile = z.infer<typeof EnumFileSchema>;
export type ReferenceTypeEntry = z.infer<typeof ReferenceTypeEntrySchema>;
export type KindEntry = z.infer<typeof KindEntrySchema>;
export type MetafileEntry = z.infer<typeof MetafileEntrySchema>;
export type ScannedDirectory = z.infer<typeof ScannedDirectorySchema>;
