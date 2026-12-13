// Writes a Y4M video (for Chromium's fake camera) showing a QR code for the given text: node make-qr-video.mjs <text> <out.y4m>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const QRCode = require('qrcode'); const sharp = require('sharp');
const [text, out] = process.argv.slice(2);
const W = 640, H = 480;
const png = await QRCode.toBuffer(text, { margin: 4, width: 400, errorCorrectionLevel: 'M' });
const { data, info } = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } }).composite([{ input: png, left: 120, top: 40 }]).greyscale().raw().toBuffer({ resolveWithObject: true });
const lum = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) lum[i] = data[i * info.channels];
const chroma = Buffer.alloc((W / 2) * (H / 2), 128);
const frame = Buffer.concat([Buffer.from('FRAME\n'), lum, chroma, chroma]);
const frames = Array.from({ length: 30 }, () => frame);
writeFileSync(out, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`), ...frames]));
