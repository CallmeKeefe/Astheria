import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import * as THREE from 'three';

async function validateVRM() {
  console.log('=== VRM VALIDATION ===\n');

  // 1. Check magic bytes
  const fs = await import('fs');
  const buf = fs.readFileSync('public/avatar.vrm');
  console.log('1. Magic bytes:', buf.slice(0, 4).toString('hex'), '(' + buf.slice(0, 4).toString('ascii') + ')');
  console.log('   Expected: 676c5446 (glTF)');
  console.log('   Status:', buf.slice(0, 4).toString('hex') === '676c5446' ? 'PASS' : 'FAIL');

  // 2. Check GLB header
  const view = new DataView(buf.buffer);
  const version = view.getUint32(4, true);
  const length = view.getUint32(8, true);
  console.log('\n2. GLB header:');
  console.log('   Version:', version, '(expected: 2)');
  console.log('   Declared length:', length, 'bytes');
  console.log('   Actual file size:', buf.length, 'bytes');
  console.log('   Status:', version === 2 && length === buf.length ? 'PASS' : 'FAIL');

  // 3. Check JSON chunk
  const jsonChunkLength = view.getUint32(12, true);
  const jsonChunkType = view.getUint32(16, false);
  console.log('\n3. JSON chunk:');
  console.log('   Length:', jsonChunkLength);
  console.log('   Type code:', '0x' + jsonChunkType.toString(16), '(expected: 0x4a534f4e)');
  console.log('   Type ASCII:', Buffer.from([
    (jsonChunkType >>> 24) & 0xff,
    (jsonChunkType >>> 16) & 0xff,
    (jsonChunkType >>> 8) & 0xff,
    jsonChunkType & 0xff
  ]).toString('ascii'));

  // Try to parse JSON
  try {
    const jsonStr = new TextDecoder().decode(buf.slice(20, 20 + jsonChunkLength));
    const jsonData = JSON.parse(jsonStr);
    console.log('   JSON valid: YES');
    console.log('   Has extensionsUsed:', jsonData.extensionsUsed ? 'YES' : 'NO');
    console.log('   Has VRM extension:', jsonData.extensions?.VRM ? 'YES' : 'NO');
    console.log('   Has buffers:', jsonData.buffers ? jsonData.buffers.length : 0, 'buffer(s)');
    console.log('   Has accessors:', jsonData.accessors ? jsonData.accessors.length : 0, 'accessor(s)');
    console.log('   Has meshes:', jsonData.meshes ? jsonData.meshes.length : 0, 'mesh(es)');
    console.log('   Status: PASS');
  } catch (e) {
    console.log('   JSON parse error:', e.message);
    console.log('   Status: FAIL');
  }

  // 4. Load with three-vrm
  console.log('\n4. Loading with @pixiv/three-vrm:');
  const loader = new GLTFLoader();
  loader.register(() => new VRMLoaderPlugin());

  return new Promise((resolve, reject) => {
    loader.load('public/avatar.vrm', (gltf) => {
      console.log('   Load: SUCCESS');
      console.log('   userData.vrm exists:', !!(gltf.userData?.vrm));

      if (gltf.userData?.vrm) {
        const vrm = gltf.userData.vrm;
        console.log('   VRM meta:', JSON.stringify(vrm.meta || {}));
        console.log('   VRM humanoid:', vrm.humanoid ? 'EXISTS' : 'MISSING');
        console.log('   VRM expressions:', vrm.expressions ? 'EXISTS' : 'MISSING');
      } else {
        console.log('   VRM metadata: MISSING (will use fallback)');
        console.log('   Mesh primitives:', gltf.scene.children.length);
      }

      console.log('\n=== VALIDATION COMPLETE ===');
      resolve();
    }, undefined, (error) => {
      console.error('   Load error:', error.message);
      console.log('\n=== VALIDATION FAILED ===');
      resolve(); // Don't reject, just report
    });
  });
}

validateVRM().then(() => process.exit(0));