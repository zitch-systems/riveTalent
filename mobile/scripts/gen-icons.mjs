// Regenerate mobile icons from the RiveTalent brand vectors.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const out = fileURLToPath(new URL('../assets/images/', import.meta.url));
await sharp(out + 'brand-square.svg', { density: 600 }).resize(1024, 1024).png().toFile(out + 'icon.png');
await sharp(out + 'brand-square.svg', { density: 600 }).resize(48, 48).png().toFile(out + 'favicon.png');
await sharp(out + 'brand-foreground.svg', { density: 600 }).resize(1024, 1024).png().toFile(out + 'android-icon-foreground.png');
await sharp(out + 'brand-foreground.svg', { density: 600 }).resize(512, 512).png().toFile(out + 'splash-icon.png');
