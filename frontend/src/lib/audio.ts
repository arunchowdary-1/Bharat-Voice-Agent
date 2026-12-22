// Gnani does not accept the WebM that browsers record, so capture the raw microphone
// samples and build a 16 kHz mono WAV from them. Nothing has to be decoded afterwards.
const RATE = 16000;

const CAPTURE = `registerProcessor("capture", class extends AudioWorkletProcessor {
  process(inputs) {
    if (inputs[0][0]) this.port.postMessage(inputs[0][0].slice());
    return true;
  }
});`;

export interface WavRecorder {
  stop: () => Promise<Blob | null>; // null if no sound arrived
}

export async function startWavRecorder(stream: MediaStream): Promise<WavRecorder> {
  const context = new AudioContext();
  const url = URL.createObjectURL(new Blob([CAPTURE], { type: "application/javascript" }));
  await context.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);

  const chunks: Float32Array[] = [];
  const source = context.createMediaStreamSource(stream);
  const capture = new AudioWorkletNode(context, "capture");
  capture.port.onmessage = (e: MessageEvent<Float32Array>) => chunks.push(e.data);
  source.connect(capture);
  capture.connect(context.destination); // keeps the node running; it outputs silence
  await context.resume();

  return {
    async stop() {
      source.disconnect();
      capture.disconnect();
      stream.getTracks().forEach(track => track.stop());
      const inputRate = context.sampleRate;
      await context.close();

      const length = chunks.reduce((total, c) => total + c.length, 0);
      if (!length) return null;
      const offline = new OfflineAudioContext(1, Math.ceil(length * RATE / inputRate), RATE);
      const buffer = offline.createBuffer(1, length, inputRate);
      const data = buffer.getChannelData(0);
      chunks.reduce((at, c) => { data.set(c, at); return at + c.length; }, 0);
      const player = offline.createBufferSource();
      player.buffer = buffer;
      player.connect(offline.destination);
      player.start();
      return encodeWav((await offline.startRendering()).getChannelData(0));
    },
  };
}

function encodeWav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}
