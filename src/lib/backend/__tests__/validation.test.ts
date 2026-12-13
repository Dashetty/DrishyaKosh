import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mapDatabaseError } from '../errors.ts';
import {
  createCategorySchema,
  createReelSchema,
  detectImageMimeFromBytes,
  normalizeDuration,
  parseYouTubeId,
  reorderReelsSchema,
  slugify,
} from '../validation.ts';

describe('parseYouTubeId', () => {
  it('extracts valid IDs from bare IDs and standard YouTube URLs', () => {
    assert.equal(parseYouTubeId('wkoX0pEwSCw'), 'wkoX0pEwSCw');
    assert.equal(
      parseYouTubeId('  https://www.youtube.com/watch?v=wkoX0pEwSCw&t=42s  '),
      'wkoX0pEwSCw',
    );
    assert.equal(parseYouTubeId('https://youtu.be/atn22-bmTPU?si=abc'), 'atn22-bmTPU');
    assert.equal(parseYouTubeId('https://m.youtube.com/shorts/acxz7hUwwEU'), 'acxz7hUwwEU');
    assert.equal(
      parseYouTubeId('https://www.youtube-nocookie.com/embed/NFm2Xjx61Q8'),
      'NFm2Xjx61Q8',
    );
    assert.equal(parseYouTubeId('youtube.com/live/S014oGZiSdI'), 'S014oGZiSdI');
  });

  it('rejects non-YouTube hosts, malformed IDs, and traversal payloads', () => {
    assert.equal(parseYouTubeId(''), null);
    assert.equal(parseYouTubeId('too-short'), null);
    assert.equal(parseYouTubeId('../etc/passwd'), null);
    assert.equal(parseYouTubeId('https://evil.example/watch?v=wkoX0pEwSCw'), null);
    assert.equal(parseYouTubeId('https://youtube.com.evil.com/watch?v=wkoX0pEwSCw'), null);
    assert.equal(parseYouTubeId('<script>alert(1)</script>'), null);
  });
});

describe('normalizeDuration', () => {
  it('normalizes m:ss and h:mm:ss runtimes including 1+ hour films', () => {
    assert.equal(normalizeDuration('02:19'), '2:19');
    assert.equal(normalizeDuration('21:30'), '21:30');
    assert.equal(normalizeDuration('0:45'), '0:45');
    assert.equal(normalizeDuration('1:02:15'), '1:02:15');
    assert.equal(normalizeDuration('01:05:09'), '1:05:09');
    assert.equal(normalizeDuration('00:08:29'), '8:29');
  });

  it('rejects invalid seconds, zero durations, and garbage text', () => {
    assert.equal(normalizeDuration('0:00'), null);
    assert.equal(normalizeDuration('0:00:00'), null);
    assert.equal(normalizeDuration('2:60'), null);
    assert.equal(normalizeDuration('1:60:00'), null);
    assert.equal(normalizeDuration('-1:20'), null);
    assert.equal(normalizeDuration('10m'), null);
  });
});

describe('slugify', () => {
  it('normalizes accents, punctuation, and trims cleanly', () => {
    assert.equal(slugify('Kurosawa — Composing Movement!'), 'kurosawa-composing-movement');
    assert.equal(slugify('“Got any hobbies?”'), 'got-any-hobbies');
    assert.equal(slugify('Café Müller 2026'), 'cafe-muller-2026');
  });
});

describe('detectImageMimeFromBytes', () => {
  it('identifies JPEG, PNG, WebP, and AVIF signatures and rejects HTML/SVG', () => {
    assert.equal(
      detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
      'image/jpeg',
    );
    assert.equal(
      detectImageMimeFromBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      ),
      'image/png',
    );
    assert.equal(
      detectImageMimeFromBytes(Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary')),
      'image/webp',
    );
    assert.equal(
      detectImageMimeFromBytes(Buffer.from('\x00\x00\x00\x1cftypavif', 'binary')),
      'image/avif',
    );
    assert.equal(
      detectImageMimeFromBytes(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')),
      null,
    );
    assert.equal(detectImageMimeFromBytes(Buffer.from('<html>not an image</html>')), null);
  });
});

describe('schemas', () => {
  it('allows drafts without a Curator Note but requires one to publish', () => {
    const draft = createReelSchema.safeParse({
      youtubeInput: 'https://youtu.be/wkoX0pEwSCw',
      title: 'Helvetica',
      creator: 'Gary Hustwit',
      year: '2007',
      genre: 'Documentary',
      category: 'category-01',
      duration: '02:19',
      curatorNote: '',
      status: 'draft',
    });
    assert.equal(draft.success, true);
    if (draft.success) {
      assert.equal(draft.data.youtubeInput, 'wkoX0pEwSCw');
      assert.equal(draft.data.duration, '2:19');
    }

    const publishedWithoutNote = createReelSchema.safeParse({
      youtubeInput: 'wkoX0pEwSCw',
      title: 'Helvetica',
      creator: 'Gary Hustwit',
      year: 2007,
      genre: 'Documentary',
      category: 'category-01',
      duration: '2:19',
      curatorNote: '   ',
      status: 'published',
    });
    assert.equal(publishedWithoutNote.success, false);
  });

  it('validates Category creation and uppercases creditLabel', () => {
    const parsed = createCategorySchema.safeParse({
      slug: 'Category-05',
      number: '05',
      title: 'Architecture',
      creditLabel: 'architect',
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.slug, 'category-05');
      assert.equal(parsed.data.creditLabel, 'ARCHITECT');
    }
  });

  it('rejects empty reorder arrays', () => {
    const res = reorderReelsSchema.safeParse({ category: 'category-01', reelIds: [] });
    assert.equal(res.success, false);
  });
});

describe('mapDatabaseError', () => {
  it('maps Postgres constraint violations to safe user-facing errors', () => {
    const dupYt = mapDatabaseError({ code: '23505', details: 'Key (youtube_id)=(abc) exists' });
    assert.equal(dupYt.status, 409);
    assert.match(dupYt.message, /YouTube video already exists/i);

    const fkCat = mapDatabaseError({
      code: '23503',
      details: 'still referenced from table reels category',
    });
    assert.equal(fkCat.status, 409);
    assert.match(fkCat.message, /Reels still belong/i);

    const immutableCatalog = mapDatabaseError({
      code: '22023',
      message: 'Catalog numbers are permanent and cannot be changed',
    });
    assert.equal(immutableCatalog.status, 400);
    assert.match(immutableCatalog.message, /permanent/i);
  });
});
