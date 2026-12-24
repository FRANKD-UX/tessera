import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

export const imageMimes = ['image/png', 'image/jpeg'] as const;
export type ImageMime = typeof imageMimes[number];
export const maxImageDimension = 16_384;
const maxPixels = 16 * 1024 * 1024;
const maxSections = 65_536;
type Section = { start: number; end: number };
type ImageInfo = { mime: ImageMime; width: number; height: number; remove: Section[] };

export function digest(data: Uint8Array): string { return bytesToHex(sha256(data)); }

export function safeDimensions(width: number, height: number): boolean {
  return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 &&
    width <= maxImageDimension && height <= maxImageDimension && width * height <= maxPixels;
}

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const allowedPng = new Set(['PLTE', 'IDAT', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'pHYs']);
const privatePng = new Set(['tEXt', 'zTXt', 'iTXt', 'tIME']);
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let code = index;
  for (let bit = 0; bit < 8; bit++) code = code & 1 ? (code >>> 1) ^ 0xedb88320 : code >>> 1;
  return code;
});

function crc32(data: Uint8Array, start: number, end: number): number {
  let crc = 0xffffffff;
  for (let i = start; i < end; i++) crc = crcTable[(crc ^ data[i]!) & 255]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function inspectPng(data: Uint8Array): ImageInfo | undefined {
  const reader = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const remove: Section[] = [];
  let offset = pngSignature.length;
  let width = 0;
  let height = 0;
  let hasImage = false;
  let endedImageData = false;
  for (let sections = 0; sections < maxSections && offset + 12 <= data.length; sections++) {
    const length = reader.getUint32(offset);
    const end = offset + 12 + length;
    if (end > data.length || crc32(data, offset + 4, end - 4) !== reader.getUint32(end - 4)) return undefined;
    const type = String.fromCharCode(...data.subarray(offset + 4, offset + 8));
    if (sections === 0) {
      if (type !== 'IHDR' || length !== 13) return undefined;
      width = reader.getUint32(offset + 8);
      height = reader.getUint32(offset + 12);
      if (!safeDimensions(width, height)) return undefined;
    } else if (type === 'IEND') {
      return length === 0 && hasImage && end === data.length ? { mime: 'image/png', width, height, remove } : undefined;
    } else if (type === 'IDAT') {
      if (endedImageData) return undefined;
      hasImage ||= length > 0;
    } else {
      endedImageData ||= hasImage;
      if (privatePng.has(type)) remove.push({ start: offset, end });
      else if (!allowedPng.has(type) || endedImageData) return undefined;
    }
    offset = end;
  }
  return undefined;
}

const jpegFrameMarkers = new Set([0xc0, 0xc1, 0xc2]);
const jpegCodingMarkers = new Set([0xc4, 0xda, 0xdb, 0xdd]);

function matchesAscii(data: Uint8Array, offset: number, value: string): boolean {
  return [...value].every((char, i) => data[offset + i] === char.charCodeAt(0));
}

function inspectJpeg(data: Uint8Array): ImageInfo | undefined {
  const reader = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const remove: Section[] = [];
  let offset = 2;
  let width = 0;
  let height = 0;
  let scan = false;
  let hasScan = false;
  for (let sections = 0; sections < maxSections && offset < data.length; sections++) {
    const start = scan ? data.indexOf(0xff, offset) : offset;
    if (start < 0 || data[start] !== 0xff) return undefined;
    offset = start + 1;
    while (data[offset] === 0xff) offset++;
    const marker = data[offset++];
    if (scan && (marker === 0 || (marker !== undefined && marker >= 0xd0 && marker <= 0xd7))) continue;
    scan = false;
    if (marker === 0xd9) return width && hasScan && offset === data.length ? { mime: 'image/jpeg', width, height, remove } : undefined;
    if (marker === undefined || offset + 2 > data.length) return undefined;
    const length = reader.getUint16(offset);
    const payload = offset + 2;
    const end = offset + length;
    if (length < 2 || end > data.length) return undefined;
    if (jpegFrameMarkers.has(marker)) {
      if (width || length < 11 || data[payload] !== 8) return undefined;
      const channels = data[payload + 5];
      if ((channels !== 1 && channels !== 3) || length !== 8 + 3 * channels) return undefined;
      height = reader.getUint16(payload + 1);
      width = reader.getUint16(payload + 3);
      if (!safeDimensions(width, height)) return undefined;
    } else if (marker === 0xfe) {
      remove.push({ start, end });
    } else if (marker === 0xe0) {
      // Retain the fixed JFIF coding header, but reject embedded thumbnails or extensions.
      if (length !== 16 || !matchesAscii(data, payload, 'JFIF\0') || data[payload + 12] || data[payload + 13]) return undefined;
    } else if (marker === 0xee) {
      if (length !== 14 || !matchesAscii(data, payload, 'Adobe')) return undefined;
    } else if (!jpegCodingMarkers.has(marker)) {
      // EXIF orientation, ICC profiles and other unqualified APP markers are not guessed or copied.
      return undefined;
    }
    if (marker === 0xda) {
      if (!width || length < 8) return undefined;
      scan = hasScan = true;
    }
    offset = end;
  }
  return undefined;
}

/** Validate the supported static raster containers without allocating decoded pixels. */
export function inspectImage(data: Uint8Array): ImageInfo | undefined {
  if (pngSignature.every((value, i) => data[i] === value)) return inspectPng(data);
  if (data[0] === 0xff && data[1] === 0xd8) return inspectJpeg(data);
  return undefined;
}

/** Preserve encoded image data while removing only known non-rendering metadata. */
export function imageForPackaging(data: Uint8Array, info: ImageInfo): Uint8Array<ArrayBuffer> {
  if (!info.remove.length) return Uint8Array.from(data);
  const removed = info.remove.reduce((total, part) => total + part.end - part.start, 0);
  const output = new Uint8Array(data.length - removed);
  let read = 0;
  let write = 0;
  for (const part of info.remove) {
    output.set(data.subarray(read, part.start), write);
    write += part.start - read;
    read = part.end;
  }
  output.set(data.subarray(read), write);
  return output;
}
