class Speaker extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(options.processorOptions.wasm), {});
    this.m = exports;
    this.port.onmessage = ({ data }) => {
      if (data.numbers) {
        const at = this.m.room(20);
        const v = new DataView(this.m.memory.buffer, at, 20);
        for (let i = 0; i < 5; i++) v.setFloat32(i * 4, data.numbers[i], true);
        this.m.happens();
      } else if (data.name) {
        const n = data.name.length, at = this.m.room(n + data.samples.byteLength);
        const to = new Uint8Array(this.m.memory.buffer, at, n + data.samples.byteLength);
        for (let i = 0; i < n; i++) to[i] = data.name.charCodeAt(i);
        to.set(new Uint8Array(data.samples.buffer), n);
        this.m.sound(n, data.round);
      }
    };
  }
  process(_, [out]) {
    const n = out[0].length, at = this.m.next(n);
    const all = new Float32Array(this.m.memory.buffer, at, n * 2);
    const left = out[0], right = out[1] || out[0];
    for (let i = 0; i < n; i++) { left[i] = all[i * 2]; right[i] = all[i * 2 + 1]; }
    return true;
  }
}
registerProcessor('speaker', Speaker);
