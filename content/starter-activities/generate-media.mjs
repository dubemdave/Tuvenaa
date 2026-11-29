import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const mediaDirectory = new URL("./media/", import.meta.url);
const sampleRate = 22050;
const tau = 2 * Math.PI;

function makeTrack(bpm, notes, style) {
  const beat = 60 / bpm;
  const beatCount = 16;
  const frames = Math.ceil(beat * beatCount * sampleRate);
  const wav = Buffer.alloc(44 + frames * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(frames * 2, 40);

  for (let i = 0; i < frames; i++) {
    const time = i / sampleRate;
    const pulse = Math.floor(time / beat);
    const age = time - pulse * beat;
    const note = notes[pulse % notes.length];
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const phase = tau * frequency * age;
    const envelope = Math.min(1, age / .018, (beat - age) / .055) * Math.exp(-age * 2);
    const bass = pulse % 4 === 0 ? Math.sin(tau * 55 * age) * Math.exp(-age * 23) * .24 : 0;
    let signal = note ? Math.sin(phase) * .32 + Math.sin(phase * 2) * .085 : 0;
    if (style === "bell" && note) signal += Math.sin(phase * 3.01) * .15 * Math.exp(-age * 5);
    if (style === "pulse" && pulse % 4 === 2) signal += Math.sin(tau * 165 * age) * Math.exp(-age * 18) * .35;
    if (style === "echo" && note) signal *= .7 + .3 * Math.cos(tau * age / beat);
    const sample = (signal * envelope + bass * Math.min(1, age / .008)) * Math.min(1, (frames - i) / 1500);
    wav.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return wav;
}

const tracks = [
  ["violet-stairs", 88, [60, 62, 64, 67, 67, 64, 62, 60], "bell"],
  ["pocket-pulse", 108, [48, 0, 48, 0], "pulse"],
  ["emerald-echo", 74, [64, 67, 69, 0, 64, 67, 69, 0], "echo"],
  ["night-lantern", 62, [55, 59, 62, 67, 66, 62, 59, 55], "bell"],
  ["sunrise-skip", 126, [67, 0, 69, 72, 67, 0, 74, 72], "echo"],
];

await mkdir(mediaDirectory, { recursive: true });
for (const [slug, bpm, notes, style] of tracks) {
  await writeFile(new URL(`${slug}.wav`, mediaDirectory), makeTrack(bpm, notes, style));
}

// Playwright is only used for offline authoring. The resulting web videos are checked in.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.TUVENAA_MEDIA_CHROME });
try {
  const page = await browser.newPage();
  for (const scene of ["orbit-mail", "little-lantern"]) {
    const recorded = await page.evaluate(async (scene) => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 360;
      document.body.append(canvas);
      const context = canvas.getContext("2d");
      const stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8", videoBitsPerSecond: 550000 });
      const chunks = [];
      const finished = new Promise((resolve, reject) => {
        recorder.ondataavailable = ({ data }) => chunks.push(data);
        recorder.onerror = reject;
        recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
      });
      const orbit = scene === "orbit-mail";
      const title = orbit ? "Orbit Mail" : "Little Lantern";
      const accent = orbit ? "#a78bfa" : "#34d399";
      const duration = 9;

      function draw(seconds) {
        const progress = Math.min(1, Math.max(0, (seconds - 1) / 5));
        const arrival = Math.max(0, (seconds - 6) / 2);
        const x = 112 + 387 * (progress * progress * (3 - 2 * progress));
        const y = 230 - 85 * Math.sin(Math.PI * progress);
        const sky = context.createLinearGradient(0, 0, 640, 360);
        sky.addColorStop(0, "#0b1020");
        sky.addColorStop(1, orbit ? "#292048" : "#113837");
        context.fillStyle = sky;
        context.fillRect(0, 0, 640, 360);
        for (let star = 0; star < 38; star++) {
          context.fillStyle = star % 6 === 0 ? accent : "#94a3b8";
          context.fillRect((star * 89 + 29) % 640, (star * 47 + 91) % 242, star % 6 === 0 ? 3 : 1, star % 6 === 0 ? 3 : 1);
        }
        context.strokeStyle = "#61708b";
        context.setLineDash([5, 9]);
        context.beginPath();
        context.moveTo(112, 230);
        context.quadraticCurveTo(300, 60, 499, 230);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = "#151b30";
        context.beginPath();
        context.ellipse(515, 300, 130, 46, 0, 0, 2 * Math.PI);
        context.fill();
        if (orbit) {
          context.fillStyle = arrival > 0 ? "#34d399" : "#64748b";
          context.beginPath();
          context.roundRect(482, 252, 76, 47, 9);
          context.fill();
          context.fillStyle = "#0b1020";
          context.fillRect(500, 267, 40, 5);
        } else {
          for (let light = 0; light < 3; light++) {
            context.fillStyle = arrival > light / 4 ? "#fde68a" : "#475569";
            context.beginPath();
            context.arc(480 + 35 * light, 274, 9, 0, 2 * Math.PI);
            context.fill();
          }
        }

        context.save();
        context.translate(x, y);
        context.fillStyle = accent;
        context.beginPath();
        context.roundRect(-40, -26, 80, 52, orbit ? 14 : 24);
        context.fill();
        if (orbit) {
          context.strokeStyle = "#201734";
          context.lineWidth = 3;
          context.beginPath();
          context.moveTo(-34, -19);
          context.lineTo(0, 4);
          context.lineTo(34, -19);
          context.stroke();
        } else {
          context.fillStyle = "#fef3c7";
          context.beginPath();
          context.arc(0, 0, 17 + 2 * Math.sin(seconds * 5), 0, 2 * Math.PI);
          context.fill();
        }
        context.fillStyle = "#0b1020";
        context.fillRect(-14, orbit ? 10 : -5, 4, 6);
        context.fillRect(10, orbit ? 10 : -5, 4, 6);
        context.restore();

        context.fillStyle = "#f8fafc";
        context.font = "bold 31px sans-serif";
        context.fillText(title, 28, 47);
        context.font = "15px sans-serif";
        context.fillStyle = "#d1d5e5";
        context.fillText("Tuvenaa original animation", 29, 73);
        context.fillStyle = "#f8fafc";
        context.fillText(seconds < 6 ? orbit ? "Pip crosses the night sky with a letter." : "Luma follows the path toward a dark garden."
          : orbit ? "Delivery complete. The mailbox lights up." : "Luma lights each garden lamp in turn.", 29, 335);
      }

      draw(0);
      recorder.start();
      const started = performance.now();
      await new Promise((resolve) => {
        function frame(now) {
          const time = (now - started) / 1000;
          draw(time);
          if (time >= duration) resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      recorder.stop();
      const bytes = await finished;
      stream.getTracks().forEach((track) => track.stop());
      canvas.remove();
      return bytes;
    }, scene);
    await writeFile(new URL(`${scene}.webm`, mediaDirectory), Buffer.from(recorded));
  }
} finally {
  await browser.close();
}
