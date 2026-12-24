const signature = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];

export function pngDimensions(data: Uint8Array) {
  if (data.byteLength < 33 || !signature.every((byte, index) => byte === data[index])) return null;
  const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return { width: header.getUint32(16), height: header.getUint32(20) };
}

export function digest(data: Uint8Array): string {
  return bytesToHex(sha256(data));
}
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
