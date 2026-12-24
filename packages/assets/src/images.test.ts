import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { imageForPackaging, inspectImage, safeDimensions } from './index';

const fixture = (name: string) => readFileSync(new URL(`../../../fixtures/m3.1/assets/${name}`, import.meta.url));
const png = fixture('river-study.png');
const jpeg = fixture('dawn-ridge.jpg');

function insertPngText(image: Buffer) {
  const entry = Buffer.from('tEXtComment\0Synthetic metadata for the integrity test');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(entry.length - 4);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(entry));
  return Buffer.concat([image.subarray(0, 33), length, entry, crc, image.subarray(33)]);
}

function jpegMarker(image: Buffer, marker: number, tag: string) {
  const data = Buffer.from(tag);
  const header = Buffer.alloc(4);
  header[0] = 0xff;
  header[1] = marker;
  header.writeUInt16BE(data.length + 2, 2);
  return Buffer.concat([image.subarray(0, 2), header, data, image.subarray(2)]);
}

describe('bounded raster packaging', () => {
  it('reads PNG and JPEG format and dimensions from their actual bytes', () => {
    expect(inspectImage(png)).toEqual({ mime: 'image/png', width: 144, height: 96, remove: [] });
    expect(inspectImage(jpeg)).toEqual({ mime: 'image/jpeg', width: 360, height: 232, remove: [] });
  });

  it('strips PNG text and JPEG comments without changing the encoded image', () => {
    for (const [withMetadata, original] of [[insertPngText(png), png], [jpegMarker(jpeg, 0xfe, 'Synthetic comment'), jpeg]]) {
      const info = inspectImage(withMetadata!);
      expect(info?.remove).toHaveLength(1);
      expect(Buffer.from(imageForPackaging(withMetadata!, info!))).toEqual(original);
    }
  });

  it('rejects corrupt, truncated, appended, unsupported and orientation-dependent content', () => {
    const corrupt = Buffer.from(png);
    corrupt[32] = corrupt[32]! ^ 1;
    for (const invalid of [corrupt, png.subarray(0, -1), jpeg.subarray(0, -2), Buffer.concat([jpeg, Buffer.from('extra')]),
      jpegMarker(jpeg, 0xe1, 'Exif\0\0'), Buffer.from('<svg/>')]) {
      expect(inspectImage(invalid)).toBeUndefined();
    }
    expect(safeDimensions(10_000, 10_000)).toBe(false);
    expect(safeDimensions(16_385, 1)).toBe(false);
  });
});
