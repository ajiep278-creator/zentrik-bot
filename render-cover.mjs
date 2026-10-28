import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { chromium } from "playwright";

const W = 1080, H = 1350;
const c = JSON.parse(fs.readFileSync("data/carousel-hari-ini.json", "utf-8"));
if (!fs.existsSync("output/foto/foto-1.jpg")) {
  console.error("output/foto/foto-1.jpg belum ada. Jalankan cari-foto.mjs dulu.");
  process.exit(1);
}
fs.mkdirSync("output/html", { recursive: true });

const grain = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`
);
const judul = JSON.stringify(c.cover.judul.replace(/\*\*/g, "")).replace(/</g, "\\u003c");
const NM = "../../node_modules/@fontsource";

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:LG;src:url(${NM}/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;position:relative;overflow:hidden;background:#1693CB}
.lapis{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
.foto{background:url(../foto/foto-1.jpg) center/cover;filter:grayscale(1) contrast(1.05) brightness(1.9)}
.terang{background:linear-gradient(180deg,#4FC3F7 0%,#FF4F9A 100%);mix-blend-mode:multiply}
.gelap{background:linear-gradient(180deg,#0A3E63 0%,#5A0F3E 100%);mix-blend-mode:lighten}
.pudar{background:linear-gradient(180deg,rgba(22,147,203,.96) 0%,rgba(22,147,203,.82) 28%,rgba(22,147,203,0) 55%)}
.grain{opacity:.3;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,${grain}")}
.logo{position:absolute;left:90px;top:80px;width:210px}
.ikon{position:absolute;right:90px;bottom:70px;width:56px}
.tag{position:absolute;left:90px;bottom:70px;display:flex;align-items:center;gap:18px;padding:12px 38px 12px 40px;background:#F0287F;color:#fff;font-family:LG;font-size:48px;letter-spacing:2px;border:9px solid #fff;border-radius:999px;box-shadow:7px 10px 0 rgba(11,42,74,.45);transform:rotate(-3deg)}
#judul{position:absolute;left:0;top:200px;width:${W}px;overflow:visible}
</style></head><body>
<div class="lapis foto"></div>
<div class="lapis terang"></div>
<div class="lapis gelap"></div>
<div class="lapis pudar"></div>
<div class="lapis grain"></div>
<img class="logo" src="../../assets/logo_zentrik_with_text_white.png">
<svg id="judul" width="${W}" height="420"></svg>
<div class="tag">GESER
  <svg width="46" height="34" viewBox="0 0 46 34"><path d="M3 17h37M26 3l14 14-14 14" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
</div>
<img class="ikon" src="../../assets/logo_zentrik_white.png">
<script>
const JUDUL = ${judul};
(async () => {
  await document.fonts.load("120px LG");
  const ctx = document.createElement("canvas").getContext("2d");
  let fs = 124;
  const bungkus = () => {
    ctx.font = fs + "px LG";
    const out = []; let cur = "";
    for (const w of JUDUL.toUpperCase().split(" ")) {
      const t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > 900 && cur) { out.push(cur); cur = w; } else cur = t;
    }
    out.push(cur); return out;
  };
  let lines = bungkus();
  while (lines.length > 3 && fs > 84) { fs -= 6; lines = bungkus(); }

  const svg = document.getElementById("judul");
  const lh = fs * 1.0;
  const garis = Math.round(fs * 0.19);
  const tulis = (attrs) => lines.forEach((t, i) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "text");
    e.setAttribute("x", 540); e.setAttribute("y", fs * 0.95 + i * lh);
    e.setAttribute("text-anchor", "middle"); e.setAttribute("font-family", "LG");
    e.setAttribute("font-size", fs); e.setAttribute("stroke-linejoin", "round");
    e.setAttribute("letter-spacing", 2);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    e.textContent = t; svg.appendChild(e);
  });
  tulis({ fill: "#0b2a4a", "fill-opacity": 0.45, stroke: "#0b2a4a", "stroke-opacity": 0.45, "stroke-width": garis, transform: "translate(7,10)" });
  tulis({ fill: "#fff", stroke: "#fff", "stroke-width": garis });
  tulis({ fill: "#F0287F" });
  document.body.dataset.siap = "1";
})();
</script></body></html>`;

fs.writeFileSync("output/html/slide-1.html", html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(pathToFileURL(path.resolve("output/html/slide-1.html")).href);
await page.waitForFunction(() => document.body.dataset.siap === "1");
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);

const png = await page.screenshot();
for (let i = 0; i < 5; i++) {
  try { fs.writeFileSync("output/slide-1.png", png); break; }
  catch (e) { if (i === 4) throw e; await new Promise((r) => setTimeout(r, 800)); }
}
await browser.close();
console.log("Selesai -> output/slide-1.png");
