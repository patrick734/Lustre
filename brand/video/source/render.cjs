const { chromium } = require("playwright");
const fs = require("fs");
const { spawn } = require("child_process");
// node render.cjs video 1920 1080 out.mp4   (or: stills 1920 1080)
// needs Playwright and ffmpeg
const [, , mode, W, H, out] = process.argv;
// fonts come from the web app's installed packages (run npm install in web/ first)
const fdir = __dirname + "/../../../web/node_modules/@fontsource-variable";
const face = (name, file) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${fs.readFileSync(fdir + file).toString("base64")}) format("woff2");font-weight:100 900}`;
const fonts = face("Fraunces", "/fraunces/files/fraunces-latin-wght-normal.woff2") + face("Inter", "/inter/files/inter-latin-wght-normal.woff2");
const html = fs.readFileSync(__dirname + "/promo.html", "utf8").replace("/*FONTS*/", fonts);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  if (mode === "stills") {
    for (const t of [3.6, 7.8, 12, 16.6, 21.2, 25.4, 30]) {
      await p.evaluate((t) => render(t), t);
      await p.screenshot({ path: `${__dirname}/still-${W}x${H}-${t}.jpg`, type: "jpeg", quality: 85 });
    }
  } else {
    const FPS = 30, D = await p.evaluate(() => DURATION);
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
      "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < D * FPS; i++) {
      await p.evaluate((t) => render(t), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
  }
  await b.close();
})();
