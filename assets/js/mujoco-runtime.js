const MUJOCO_VERSION = '3.14.0';
const MUJOCO_CDN = `https://cdn.jsdelivr.net/npm/@mujoco/mujoco@${MUJOCO_VERSION}/`;
export const WASM_BYTES = 10313475; // uncompressed mujoco.wasm, only used for the progress bar
// SHA-384 of the official @mujoco/mujoco 3.14.0 mujoco.wasm. The binary is checked before it
// is compiled, so a tampered download is rejected (mujoco.js itself is pinned in the import map).
const WASM_SHA384 = 'yUuo1e5vsKVdwGK/50EAcmLctW+k7cc1irF9hGZ4/wkx0INyHkL7ipP3vqg09Pg1';

async function verifySha384(bytes, expected) {
  if (!crypto.subtle) throw new Error('crypto.subtle unavailable (needs HTTPS)');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-384', bytes));
  let bin = '';
  for (const b of digest) bin += String.fromCharCode(b);
  if (btoa(bin) !== expected) throw new Error('mujoco.wasm failed its integrity check');
}

export async function fetchBytes(url, onChunk) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  if (!onChunk || !res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    onChunk(value.length);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  return out;
}

// All three robots share one verified WASM module and keep separate models.
let runtime;
async function init(onChunk) {
  const [module, wasm] = await Promise.all([
    import(`${MUJOCO_CDN}mujoco.js`),
    fetchBytes(`${MUJOCO_CDN}mujoco.wasm`, onChunk),
  ]);
  await verifySha384(wasm, WASM_SHA384);
  return module.default({ wasmBinary: wasm });
}

export function loadMuJoCo(onChunk) {
  if (!runtime) runtime = init(onChunk).catch(err => { runtime = null; throw err; });
  return runtime;
}
