#!/usr/bin/env node
/**
 * Creates a minimal VRM placeholder file.
 * This generates a simple GLB (which can be loaded as VRM placeholder by Three.js)
 */

import { writeFileSync } from 'fs';
import { join } from 'path';

const OUTPUT_PATH = join(process.cwd(), 'public/avatar.vrm');

function createGlb() {
  // Create a minimal GLB with just a triangle (valid GLB structure)
  // This is a simplified approach - we'll create a small valid GLB

  const json = {
    asset: { version: '2.0' },
    scenes: [{ node: 0 }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 1, NORMAL: 2 }, indices: 0, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.6, 0.8, 1, 1], roughnessFactor: 0.4 } }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3' },  // positions
      { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' },  // normals
      { bufferView: 2, componentType: 5123, count: 6, type: 'SCALAR' } // indices
    ]
  };

  // Binary buffer for vertex data (triangles)
  // 4 vertices of a simple pyramid/triangle fan
  const positions = new Float32Array([
    0, 0, 0,      // center
    -0.3, 0, 0.3,  // bottom left front
    0.3, 0, 0.3,   // bottom right front
    0, 0, 0.6,     // top
    0, 0, -0.3,    // bottom back
  ]);

  const normals = new Float32Array([
    0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0
  ]);

  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);

  const positionBuffer = new ArrayBuffer(positions.byteLength);
  new Float32Array(positionBuffer).set(positions);

  const normalBuffer = new ArrayBuffer(normals.byteLength);
  new Float32Array(normalBuffer).set(normals);

  const indexBuffer = new ArrayBuffer(indices.byteLength);
  new Uint16Array(indexBuffer).set(indices);

  // Update JSON with bufferView info
  json.accessors[0].bufferView = 0;
  json.accessors[1].bufferView = 1;
  json.accessors[2].bufferView = 2;
  json.buffers = [{ byteLength: 0 }];

  const jsonFinal = JSON.stringify(json);
  const jsonEncoded = new TextEncoder().encode(jsonFinal);

  // Pad JSON to 4-byte boundary
  const jsonPadding = (4 - (jsonEncoded.length % 4)) % 4;
  const paddedJson = new Uint8Array(jsonEncoded.length + jsonPadding);
  paddedJson.set(jsonEncoded);
  for (let i = 0; i < jsonPadding; i++) {
    paddedJson[jsonEncoded.length + i] = 0x20; // space padding
  }

  // Build binary buffer
  const binaryBuffer = new ArrayBuffer(positionBuffer.byteLength + normalBuffer.byteLength + indexBuffer.byteLength);
  const binaryView = new Uint8Array(binaryBuffer);
  binaryView.set(new Uint8Array(positionBuffer), 0);
  binaryView.set(new Uint8Array(normalBuffer), positionBuffer.byteLength);
  binaryView.set(new Uint8Array(indexBuffer), positionBuffer.byteLength + normalBuffer.byteLength);

  // Build GLB
  const totalLength = 12 + 8 + paddedJson.length + 8 + binaryBuffer.byteLength;

  const glb = new Uint8Array(totalLength);
  let offset = 0;

  // Header
  const view = new DataView(glb.buffer);
  view.setUint32(offset, 0x46546C67, false); // 'glTF'
  offset += 4;
  view.setUint32(offset, 2, true); // version 2
  offset += 4;
  view.setUint32(offset, totalLength, true); // total length
  offset += 4;

  // JSON chunk
  view.setUint32(offset, paddedJson.length, true);
  offset += 4;
  view.setUint32(offset, 0x4E4F534A, false); // 'JSON'
  offset += 4;
  glb.set(paddedJson, offset);
  offset += paddedJson.length;

  // BIN chunk
  view.setUint32(offset, binaryBuffer.byteLength, true);
  offset += 4;
  view.setUint32(offset, 0x004E4942, false); // 'BIN\0'
  offset += 4;
  glb.set(new Uint8Array(binaryBuffer), offset);

  return glb;
}

// Create the minimal GLB and save as .vrm
const glb = createGlb();
writeFileSync(OUTPUT_PATH, Buffer.from(glb.buffer));

console.log(`Created placeholder GLB file at ${OUTPUT_PATH}`);
console.log('Size:', glb.length, 'bytes');
console.log('');
console.log('This is a minimal GLB (triangle mesh) that provides basic geometry fallback.');
console.log('Note: Full VRM support requires proper VRM files with humanoid rig and expressions.');
console.log('The Three.js VRMLoaderPlugin will fail to parse VRM-specific data, but the mesh will still render.');