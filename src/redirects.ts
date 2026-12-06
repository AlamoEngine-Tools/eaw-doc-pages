/**
 * Old MkDocs URLs -> their pages on this site, so nothing indexed before the move 404s.
 * Read by `astro.config.mjs` (`redirects`).
 */

/** The vanilla Lua libraries; the MkDocs pages used the lower-cased name as the slug. */
export const luaLibraries = [
  'PGDebug',
  'PGBase',
  'PGBaseDefinitions',
  'PGCommands',
  'PGEvents',
  'PGMoveUnits',
  'PGSpawnUnits',
  'PGStateMachine',
  'PGStoryMode',
  'PGTaskForce',
  'PGAICommands',
  'PGInterventions',
] as const;

/** The hardcoded sets of schema 2.x; schema 3.0.0 made them enums. */
export const formerSets = ['AbilityClass', 'AbilityType', 'BehaviorModule'] as const;

export const redirects: Record<string, string> = {
  '/xml/sets/': '/xml/enums/',
  ...Object.fromEntries(formerSets.map((name) => [`/xml/sets/${name}/`, `/xml/enums/${name}/`])),
  // The parents of the story type pages; the types are listed on one page.
  '/xml/story-events/': '/xml/story-events-and-rewards/',
  '/xml/story-rewards/': '/xml/story-events-and-rewards/',
  '/techdoc/': '/xml/',
  '/techdoc/reference/xml/': '/xml/',
  '/techdoc/reference/xml/xml-tag-overview/': '/xml/',
  '/techdoc/reference/xml/xml-events-rewards/': '/xml/story-events-and-rewards/',
  '/techdoc/reference/lua/': '/lua/',
  '/techdoc/reference/lua/luafunctions/': '/lua/functions/',
  '/techdoc/reference/lua/libraries/': '/lua/libraries/',
  ...Object.fromEntries(
    luaLibraries.map((name) => [`/techdoc/reference/lua/libraries/${name.toLowerCase()}/`, `/lua/libraries/${name}/`]),
  ),
  '/techdoc/reference/lua/lua-script-lifecycle/': '/lua/script-lifecycle/',
  '/techdoc/reference/lua/foc-lua-scripts/': '/lua/script-categories/',
  '/techdoc/reference/lua/eaw-lua-tips/': '/lua/tips/',
  '/techdoc/issues/lua/issues/': '/lua/known-issues/',
  // The 2006 map editor walkthrough was one page; its rewrite is a section of subpages.
  '/tools/eaw/map_editor/': '/tools/eaw/map-editor/',
};
