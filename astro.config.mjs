import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { luaLibraries, redirects } from './src/redirects.ts';
import { draftSlugs, publishedSidebar } from './src/lib/drafts.ts';

// Starlight leaves draft pages out of production builds and refuses a sidebar entry for one there.
const published = (items) =>
  process.env.NODE_ENV === 'production'
    ? publishedSidebar(items, draftSlugs(fileURLToPath(new URL('./src/content/docs', import.meta.url))))
    : items;

export default defineConfig({
  site: 'https://aet-sweaw-modding.readthedocs.io',
  integrations: [
    starlight({
      title: 'Empire at War Modding Documentation',
      favicon: '/aet_icon.png',
      logo: { src: './public/aet_icon.png', alt: 'Alamo Engine Tools' },
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/AlamoEngine-Tools' }],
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
      // The link preview image of every page (scripts/make-share-image.mjs renders it).
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: 'https://aet-sweaw-modding.readthedocs.io/og.png' } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Empire at War Modding Documentation' } },
      ],
      // The 404 page is src/pages/404.astro, in the datasheet layout; Starlight's own 404 route
      // would render its default page at the same address.
      disable404Route: true,
      // Search titles with the product's or the site's name, breadcrumb markup, and previous and
      // next links named after their section.
      routeMiddleware: './src/route-data.ts',
      components: {
        // Appends the Giscus thread to every hand-written page unless it sets `comments: false`.
        MarkdownContent: './src/components/overrides/MarkdownContent.astro',
        // Adds the identity line and the repository links under Starlight's footer.
        Footer: './src/components/overrides/Footer.astro',
        // Adds the back-to-top button outside the content column, above the "On this page" sidebar.
        PageFrame: './src/components/overrides/PageFrame.astro',
      },
      // Sidebar labels: `label` is the English (root locale) text; a further locale adds its
      // label under `translations` keyed by its language tag (Starlight's own mechanism).
      sidebar: published([
        { label: 'Home', translations: {}, link: '/' },
        {
          label: 'Tools',
          translations: {},
          items: [
            { slug: 'tools', label: 'Overview', translations: {} },
            {
              label: 'Empire at War Tools',
              translations: {},
              items: [
                { slug: 'tools/eaw', label: 'Overview', translations: {} },
                {
                  label: 'Map Editor',
                  translations: {},
                  items: [
                    { slug: 'tools/eaw/map-editor', label: 'Overview', translations: {} },
                    { slug: 'tools/eaw/map-editor/interface', label: 'Interface', translations: {} },
                    { slug: 'tools/eaw/map-editor/skirmish-map' },
                    { slug: 'tools/eaw/map-editor/markers-and-structures' },
                    { slug: 'tools/eaw/map-editor/passability-and-ai-zones' },
                    { slug: 'tools/eaw/map-editor/land-map-checklist' },
                  ],
                },
                { slug: 'tools/eaw/mod-tools' },
                { slug: 'tools/eaw/particle_editor' },
                { slug: 'tools/eaw/alo_viewer' },
              ],
            },
            {
              label: 'Modelling and Texturing',
              translations: {},
              items: [
                { slug: 'tools/modelling', label: 'Overview', translations: {} },
                { slug: 'tools/modelling/blender' },
                { slug: 'tools/modelling/autodesk' },
                { slug: 'tools/texturing/substance_suite' },
              ],
            },
            { slug: 'tools/code/vscode' },
          ],
        },
        {
          label: 'XML',
          translations: {},
          items: [
            { label: 'Overview', translations: {}, link: '/xml/' },
            { label: 'Types', translations: {}, link: '/xml/types/' },
            { label: 'Tags', translations: {}, link: '/xml/tags/' },
            { label: 'Enums', translations: {}, link: '/xml/enums/' },
            { label: 'Kinds', translations: {}, link: '/xml/kinds/' },
            { label: 'Files', translations: {}, link: '/xml/files/' },
          ],
        },
        {
          label: 'Story Mode',
          translations: {},
          items: [
            { slug: 'story', label: 'Overview', translations: {} },
            { slug: 'story/plots' },
            { slug: 'story/events-and-prerequisites' },
            { slug: 'story/reward-behaviour' },
            { slug: 'story/flags-and-branches' },
            { slug: 'story/tactical-battles' },
            { slug: 'story/dialogs' },
            { slug: 'story/lua-and-multiplayer' },
            {
              label: 'Reference',
              translations: {},
              items: [
                { label: 'Events', translations: {}, link: '/story/events/' },
                { label: 'Rewards', translations: {}, link: '/story/rewards/' },
                { label: 'Names', translations: {}, link: '/story/names/' },
                { label: 'Dialog Commands', translations: {}, link: '/xml/enums/StoryDialogCommand/' },
              ],
            },
          ],
        },
        {
          label: 'Lua',
          translations: {},
          items: [
            { label: 'Overview', translations: {}, link: '/lua/' },
            {
              label: 'Engine Functions',
              translations: {},
              items: [
                { label: 'Overview', translations: {}, link: '/lua/engine/' },
                { label: 'Functions', translations: {}, link: '/lua/functions/' },
                { label: 'Classes', translations: {}, link: '/lua/classes/' },
                { label: 'Globals', translations: {}, link: '/lua/globals/' },
                { label: 'Entry Points', translations: {}, link: '/lua/entry-points/' },
              ],
            },
            {
              label: 'Libraries',
              translations: {},
              collapsed: true,
              items: [
                { label: 'Overview', translations: {}, link: '/lua/libraries/' },
                ...luaLibraries.map((name) => ({ label: name, translations: {}, link: `/lua/libraries/${name}/` })),
              ],
            },
            {
              label: 'Concepts',
              translations: {},
              items: [
                { slug: 'lua/script-lifecycle' },
                { slug: 'lua/script-categories' },
                { slug: 'lua/tips' },
                { slug: 'lua/known-issues' },
              ],
            },
          ],
        },
        {
          label: 'Empire at War Edit',
          translations: {},
          items: [
            { slug: 'eaw-edit', label: 'Overview', translations: {} },
            { slug: 'eaw-edit/setup' },
            {
              label: 'Features',
              translations: {},
              items: [
                { slug: 'eaw-edit/xml' },
                { slug: 'eaw-edit/lua' },
                { slug: 'eaw-edit/lua-debugger' },
                { slug: 'eaw-edit/story' },
                { slug: 'eaw-edit/model-preview' },
                { slug: 'eaw-edit/encyclopedia' },
                { slug: 'eaw-edit/mod-browser' },
                { slug: 'eaw-edit/localisation' },
              ],
            },
            {
              label: 'Tutorials',
              translations: {},
              items: [
                { slug: 'eaw-edit/tutorials', label: 'Overview', translations: {} },
                { slug: 'eaw-edit/tutorials/setup', label: 'Setup', translations: {} },
                { slug: 'eaw-edit/tutorials/xml', label: 'XML Editing', translations: {} },
                { slug: 'eaw-edit/tutorials/lua', label: 'Lua Editing', translations: {} },
                { slug: 'eaw-edit/tutorials/lua-debugger', label: 'Lua Debugger', translations: {} },
                { slug: 'eaw-edit/tutorials/story', label: 'Story Mode', translations: {} },
                { slug: 'eaw-edit/tutorials/model-preview', label: 'Model Preview', translations: {} },
                { slug: 'eaw-edit/tutorials/encyclopedia', label: 'Encyclopedia Preview', translations: {} },
                { slug: 'eaw-edit/tutorials/mod-browser', label: 'Mod Browser', translations: {} },
                { slug: 'eaw-edit/tutorials/localisation', label: 'Localisation Editor', translations: {} },
              ],
            },
            {
              label: 'Reference',
              translations: {},
              items: [
                { label: 'Commands', translations: {}, link: '/eaw-edit/commands/' },
                { label: 'Settings', translations: {}, link: '/eaw-edit/settings/' },
                { label: 'Diagnostics', translations: {}, link: '/eaw-edit/diagnostics/' },
                { slug: 'eaw-edit/suppressions' },
                { slug: 'eaw-edit/downloads' },
              ],
            },
            {
              label: 'Releases',
              translations: {},
              items: [
                { label: "What's New", translations: {}, link: '/eaw-edit/whats-new/' },
                { label: 'SBOM', translations: {}, link: '/eaw-edit/sbom/' },
              ],
            },
            { slug: 'eaw-edit/troubleshooting' },
          ],
        },
        { slug: 'contributing' },
      ]),
    }),
    sitemap(),
  ],
  redirects,
});
