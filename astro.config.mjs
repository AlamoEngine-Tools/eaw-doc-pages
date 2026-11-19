import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://aet-sweaw-modding.readthedocs.io',
  integrations: [
    starlight({
      title: 'Empire at War modding documentation',
      favicon: '/aet_icon.png',
      defaultLocale: 'root',
      locales: { root: { label: 'English', lang: 'en' } },
      customCss: [
        '@fontsource/ibm-plex-sans/400.css',
        '@fontsource/ibm-plex-sans/400-italic.css',
        '@fontsource/ibm-plex-sans/500.css',
        '@fontsource/ibm-plex-sans/600.css',
        '@fontsource/ibm-plex-mono/400.css',
        '@fontsource/ibm-plex-mono/500.css',
        './src/styles/tokens.css',
        './src/styles/custom.css',
      ],
      editLink: {
        baseUrl: 'https://github.com/AlamoEngine-Tools/eaw-doc-pages/edit/main/',
      },
      lastUpdated: true,
      // Sidebar labels: `label` is the English (root locale) text; a further locale adds its
      // label under `translations` keyed by its language tag (Starlight's own mechanism).
      sidebar: [
        {
          label: 'XML',
          translations: {},
          items: [
            { label: 'Overview', translations: {}, link: '/xml/' },
            { label: 'Types', translations: {}, link: '/xml/types/' },
            { label: 'Tags', translations: {}, link: '/xml/tags/' },
            { label: 'Enums', translations: {}, link: '/xml/enums/' },
            { label: 'Sets', translations: {}, link: '/xml/sets/' },
            { label: 'Kinds', translations: {}, link: '/xml/kinds/' },
            { label: 'Files', translations: {}, link: '/xml/files/' },
            { label: 'Unresolved references', translations: {}, link: '/xml/unresolved-references/' },
          ],
        },
        {
          label: 'Lua',
          translations: {},
          items: [
            { label: 'Overview', translations: {}, link: '/lua/' },
            { label: 'Functions', translations: {}, link: '/lua/functions/' },
            { label: 'Classes', translations: {}, link: '/lua/classes/' },
            { label: 'Libraries', translations: {}, link: '/lua/libraries/' },
            { label: 'Entry points', translations: {}, link: '/lua/entry-points/' },
          ],
        },
        {
          label: 'Editor',
          translations: {},
          items: [{ label: 'Diagnostics', translations: {}, link: '/editor/diagnostics/' }],
        },
      ],
    }),
    sitemap(),
  ],
  redirects: {},
});
