let context = null, node = null, wasm = null, starting = false;
const ready = [], waiting = [];
export const state = { sent: 0, sounds: 0, get running() { return !!node && context.state === 'running'; } };
const text = b => new TextDecoder().decode(b);
export function files(pack) {
  const v = new DataView(pack.buffer, pack.byteOffset, pack.byteLength), out = new Map();
  for (let at = 8; at < pack.length;) {
    const n = v.getUint32(at, true), name = text(pack.subarray(at + 4, at + 4 + n));
    const size = v.getUint32(at + 4 + n, true), from = at + 8 + n;
    out.set(name, pack.subarray(from, from + size));
    at = from + size;
  }
  return out;
}
export function load(pack, module, version) {
  wasm = module;
  const all = files(pack), list = [];
  const early = /^(tap|page|air|tick|tock|lift|lay|rustle|snip|percal_hello|guitar)/;
  for (const line of text(all.get('sound/index.txt')).split('\n')) {
    const [name, round] = line.split(' '), bytes = all.get(`sound/${name}.ogg`);
    if (bytes) list.push({ name, round: round === '1' ? 1 : 0, bytes: bytes.slice() });
  }
  list.sort((a, b) => early.test(b.name) - early.test(a.name));
  const worker = new Worker(`./sound-worker.js?v=${version}`);
  worker.onmessage = ({ data }) => { if (data.name) { state.sounds++; node ? hand(data) : ready.push(data); } };
  worker.onerror = () => {  };
  worker.postMessage({ wasm, files: list });
  if (starting && !node) { starting = false; start(version); }
}
const hand = s => node.port.postMessage(s, [s.samples.buffer]);
export async function start(version) {
  if (context && context.state !== 'running') context.resume().catch(() => {});
  if (starting) return;
  starting = true;
  if (!wasm) return; // (still on its way: `load` starts it)
  try {
    context ||= new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000, latencyHint: 'interactive' });
    context.resume().catch(() => {});
    await context.audioWorklet.addModule(`./audio-worklet.js?v=${version}`);
    node = new AudioWorkletNode(context, 'speaker', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm } });
    node.connect(context.destination);
    for (const s of ready.splice(0)) hand(s);
    for (const n of waiting.splice(0)) node.port.postMessage({ numbers: n });
  } catch { node = null; }
}
export function happens(numbers) {
  state.sent++;
  if (node) node.port.postMessage({ numbers });
  else if (numbers[0] >= 21 && waiting.length < 40) waiting.push(numbers);
}
export function pause(yes) {
  if (!context) return;
  (yes ? context.suspend() : context.resume()).catch(() => {});
}
