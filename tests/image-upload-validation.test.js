import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSupportedImageSignature, UploadService } from '../Service/UploadService.js';

test('upload validation accepts JPEG, PNG and WebP signatures only when MIME matches', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = Buffer.from('RIFF0000WEBP', 'ascii');

  assert.equal(hasSupportedImageSignature('image/jpeg', jpeg), true);
  assert.equal(hasSupportedImageSignature('image/png', png), true);
  assert.equal(hasSupportedImageSignature('image/webp', webp), true);
  assert.equal(hasSupportedImageSignature('image/jpeg', png), false);
  assert.equal(hasSupportedImageSignature('image/svg+xml', Buffer.from('<svg/>')), false);
  assert.equal(hasSupportedImageSignature('image/png', Buffer.from([0x89, 0x50])), false);
});

test('upload service rejects invalid image bytes before calling Cloudinary', async () => {
  await assert.rejects(
    UploadService.uploadImage(
      { mimetype: 'image/png', buffer: Buffer.from('not an image') },
      'tests',
    ),
    /contents do not match/i,
  );
});
