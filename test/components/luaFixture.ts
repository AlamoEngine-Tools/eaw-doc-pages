import type { LuaFunction } from '../../src/loaders/lua-types';

export const fn: LuaFunction = {
  name: 'Find_Nearest',
  file: 'api.d.lua',
  line: 10,
  args: ['from', 'filter'],
  doc: ['Finds the nearest <object>.', '', 'Second `paragraph`.'],
  params: [
    {
      name: 'from',
      optional: false,
      type: { text: 'GameObject|AITargetLocation|nil', members: ['GameObject', 'AITargetLocation', 'nil'] },
      doc: 'Origin.',
      aetref: { kind: 'XmlObject', target: 'Faction' },
    },
    {
      name: 'filter',
      optional: true,
      type: { text: 'string', members: ['string'] },
      doc: '',
      aetref: { kind: 'Enum', target: 'AbilityFlagType' },
    },
  ],
  vararg: 'any',
  returns: [{ type: { text: 'GameObject', members: ['GameObject'] }, doc: 'The object.' }],
  overloads: ['fun(from: GameObject): GameObject'],
  deprecated: true,
  returnCast: 'GameObject',
  isEntryPoint: true,
  entryKinds: ['object', 'story'],
};
