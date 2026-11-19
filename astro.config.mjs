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
      sidebar: [],
    }),
    sitemap(),
  ],
  redirects: {},
});
