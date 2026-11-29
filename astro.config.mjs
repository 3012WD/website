import { defineConfig } from 'astro/config';

export default defineConfig({
  site: process.env.WD_SITE_URL || 'https://www.3012wd.be',
  base: '/',
  devToolbar: { enabled: false },
  trailingSlash: 'always',
});
