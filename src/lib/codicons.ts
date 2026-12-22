/**
 * The Codicons the site draws (VS Code's icon set, @vscode/codicons, CC BY 4.0; credited in the
 * footer). Listing them makes a misspelt name a type error, and a test checks each file exists.
 */
export const CODICONS = [
  'arrow-right',
  'arrow-up',
  'book',
  'cloud-download',
  'comment',
  'error',
  'extensions',
  'file-code',
  'folder',
  'github',
  'info',
  'issues',
  'library',
  'list-unordered',
  'package',
  'question',
  'references',
  'rocket',
  'settings-gear',
  'star-full',
  'symbol-class',
  'symbol-color',
  'symbol-enum',
  'symbol-event',
  'symbol-field',
  'symbol-interface',
  'symbol-key',
  'symbol-method',
  'symbol-namespace',
  'symbol-parameter',
  'symbol-property',
  'symbol-variable',
  'terminal',
  'tools',
  'warning',
] as const;

export type CodiconName = (typeof CODICONS)[number];
