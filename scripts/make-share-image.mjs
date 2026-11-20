// Renders the site's share image (link previews in chat apps and social sites) to
// public/og.png: 1200 x 630, the Alamo Engine Tools icon beside the site's name, in the light
// theme's colours (src/styles/tokens.css). Run it again after the site name changes.
// Usage: node scripts/make-share-image.mjs
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const W = 1200;
const H = 630;
const ground = '#f6f7fa';
const ink = '#1c2430';
const muted = '#5b6878';
const accent = '#0b63c5';

const icon = await sharp(readFileSync('public/aet_icon.png')).resize(300, 300, { fit: 'contain', background: ground }).png().toBuffer();
const text = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="${ground}"/>
  <rect width="16" height="${H}" fill="${accent}"/>
  <g font-family="IBM Plex Sans, Segoe UI, Arial, sans-serif" fill="${ink}">
    <text x="440" y="255" font-size="56" font-weight="600">Empire at War</text>
    <text x="440" y="330" font-size="56" font-weight="600">Modding Documentation</text>
    <text x="440" y="405" font-size="30" fill="${muted}">Tools, XML, Lua, and Empire at War Edit</text>
  </g>
</svg>`;
await sharp(Buffer.from(text))
  .composite([{ input: icon, left: 90, top: (H - 300) / 2 }])
  .png({ compressionLevel: 9 })
  .toFile('public/og.png');
console.log('public/og.png written');
