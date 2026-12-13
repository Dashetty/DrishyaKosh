import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import {
  THUMBNAIL_HEIGHT,
  THUMBNAIL_WIDTH,
  buildThumbnailObjectPath,
  processThumbnailBuffer,
} from '../thumbnail.ts';
import { detectImageMimeFromBytes } from '../validation.ts';

describe('thumbnail pipeline', () => {
  it('converts a PNG buffer into a 1280x720 WebP image', async () => {
    const png = await sharp({
      create: {
        width: 400,
        height: 300,
        channels: 3,
        background: { r: 60, g: 16, b: 22 },
      },
    })
      .png()
      .toBuffer();

    const result = await processThumbnailBuffer(new Uint8Array(png), 'image/png');
    assert.equal(result.contentType, 'image/webp');
    assert.equal(result.width, THUMBNAIL_WIDTH);
    assert.equal(result.height, THUMBNAIL_HEIGHT);
    assert.equal(detectImageMimeFromBytes(result.buffer), 'image/webp');

    const meta = await sharp(result.buffer).metadata();
    assert.equal(meta.width, 1280);
    assert.equal(meta.height, 720);
    assert.equal(meta.format, 'webp');
  });

  it('rejects empty buffers and disguised HTML/SVG payloads', async () => {
    await assert.rejects(() => processThumbnailBuffer(new Uint8Array()), /empty/i);
    await assert.rejects(
      () =>
        processThumbnailBuffer(
          new Uint8Array(Buffer.from('<html><script>alert(1)</script></html>')),
          'image/jpeg',
        ),
      /Unsupported image format/i,
    );
  });

  it('builds safe versioned object paths and rejects invalid IDs', () => {
    assert.equal(
      buildThumbnailObjectPath('wkoX0pEwSCw', 1700000000000),
      'wkoX0pEwSCw-1700000000000.webp',
    );
    assert.throws(() => buildThumbnailObjectPath('../evil'), /Invalid YouTube/i);
  });
});
