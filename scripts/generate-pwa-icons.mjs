import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);

  const crcInput = Buffer.concat([typeBuf, data]);
  let crcValue = 0xFFFFFFFF;
  for (let i = 0; i < crcInput.length; i++) {
    crcValue = (crcValue >>> 8) ^ crcTable[(crcValue ^ crcInput[i]) & 0xFF];
  }
  crc.writeUInt32BE((crcValue ^ 0xFFFFFFFF) >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function writePNG(path, width, height, fillFn) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const rowBytes = width * 3;
  const raw = Buffer.alloc(height * (1 + rowBytes));
  for (let y = 0; y < height; y++) {
    const offset = y * (1 + rowBytes);
    raw[offset] = 0; // filter type: none
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fillFn(x, y, width, height);
      raw[offset + 1 + x * 3] = r;
      raw[offset + 2 + x * 3] = g;
      raw[offset + 3 + x * 3] = b;
    }
  }

  const idat = deflateRawSync(raw);

  const png = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  writeFileSync(path, png);
  console.log(`Wrote ${path} (${png.length} bytes)`);
}

// Solid brand color with a simple centered mark
const brandR = 99;
const brandG = 102;
const brandB = 241; // indigo-500

writePNG('apple-touch-icon.png', 180, 180, (x, y, w, h) => {
  const cx = w / 2, cy = h / 2;
  const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
  if (d < w * 0.38) return [brandR, brandG, brandB];
  if (d < w * 0.42) return [255, 255, 255];
  return [248, 250, 252];
});

writePNG('pwa-192x192.png', 192, 192, (x, y, w, h) => {
  const cx = w / 2, cy = h / 2;
  const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
  if (d < w * 0.38) return [brandR, brandG, brandB];
  if (d < w * 0.42) return [255, 255, 255];
  return [248, 250, 252];
});

writePNG('pwa-512x512.png', 512, 512, (x, y, w, h) => {
  const cx = w / 2, cy = h / 2;
  const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
  if (d < w * 0.38) return [brandR, brandG, brandB];
  if (d < w * 0.42) return [255, 255, 255];
  return [248, 250, 252];
});
