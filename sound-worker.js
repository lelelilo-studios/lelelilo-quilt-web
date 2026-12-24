onmessage = async ({ data: { wasm, files } }) => {
  const { exports: m } = (await WebAssembly.instantiate(wasm, {})).instance;
  for (const { name, round, bytes } of files) {
    const to = m.room(bytes.length);
    new Uint8Array(m.memory.buffer, to, bytes.length).set(bytes);
    const n = m.unpack();
    if (!n) continue;
    const from = m.unpacked(), samples = new Int16Array(m.memory.buffer, from, n).slice();
    postMessage({ name, round, samples }, [samples.buffer]);
  }
  postMessage({ done: true });
  close();
};
