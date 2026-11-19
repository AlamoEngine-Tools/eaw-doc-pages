import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://aet-sweaw-modding.readthedocs.io',
  integrations: [
    starlight({
      title: 'Empire at War modding documentation',
      favicon: '/aet_icon.png',
      customCss: ['./src/styles/custom.css'],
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
