import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { chromium } from "playwright";

const W = 1080, H = 1350;
const PH = 720;          // tinggi area foto (slide genap, foto di atas)
const PB = 700;          // tinggi area foto (slide ganjil, foto di bawah)
const UKURAN_TEKS = 44;  // ubah kalau mau teks lebih besar/kecil

const c = JSON.parse(fs.readFileSync("data/carousel-hari-ini.json", "utf-8"));
fs.mkdirSync("output/html", { recursive: true });

// ---------- tepi sobekan kertas ----------
function rnd(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function tepi(seed, base, amp) {
  const r = rnd(seed);
  const pts = [];
  for (let x = 0; x <= W; x += 12) {
    const y = base + Math.sin(x / 90 + seed) * amp * 0.6 + (r() - 0.5) * amp * 1.4;
    pts.push([x, Math.round(y)]);
  }
  return pts;
}
const px = (p) => p.map(([x, y]) => `${x}px ${y}px`).join(",");
const polyAtas = (seed, base) =>
  `polygon(0px 0px, ${W}px 0px, ${px(tepi(seed, base, 10).reverse())})`;
const polyBawah = (seed, base, h) =>
  `polygon(${px(tepi(seed, base, 10))}, ${W}px ${h}px, 0px ${h}px)`;

// ---------- teks ----------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (s) =>
  esc(s).replace(/'(.+?)'/g, "‘$1’").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
function isi(s) {
  if (s.tipe === "poin")
    return `<p>${fmt(s.pembuka)}</p><ul>${s.poin.map((p) => `<li>${fmt(p)}</li>`).join("")}</ul>`;
  return `<p>${fmt(s.teks)}</p>`;
}

// ---------- grain ----------
const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`;
const grain = encodeURIComponent(svg);

const FONT = "../../node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin";

function html(s, no) {
  const A = no % 2 === 0; // genap: foto di atas
  const fotoUrl = `../foto/foto-${no}.jpg`;

  const grad = A
    ? `<div class="blok" style="top:${PH - 40}px;height:${H - PH + 40}px;background:linear-gradient(125deg,#1B93CF 0%,#7B58B0 45%,#EE2A86 100%)"></div>`
    : `<div class="blok" style="top:0;height:690px;background:linear-gradient(125deg,#EE2A86 0%,#8A4FA8 50%,#1B93CF 100%)"></div>`;

  const putih = A
    ? `<div class="blok" style="top:0;height:${PH + 60}px;background:#fff;clip-path:${polyAtas(7, PH + 16)}"></div>`
    : `<div class="blok" style="top:${H - PB}px;height:${PB}px;background:#fff;clip-path:${polyBawah(7, 14, PB)}"></div>`;

  const foto = A
    ? `<div class="blok" style="top:0;height:${PH + 60}px;background:url(${fotoUrl}) center/cover;clip-path:${polyAtas(3, PH)}"></div>`
    : `<div class="blok" style="top:${H - PB}px;height:${PB}px;background:url(${fotoUrl}) center/cover;clip-path:${polyBawah(3, 30, PB)}"></div>`;

  const shade = A
    ? `<div class="blok" style="top:0;height:260px;background:linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,0))"></div>`
    : `<div class="blok" style="top:${H - 260}px;height:260px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.4))"></div>`;

  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:PJS;font-weight:400;src:url(${FONT}-400-normal.woff2)}
@font-face{font-family:PJS;font-weight:700;src:url(${FONT}-700-normal.woff2)}
*{margin:0;padding:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;position:relative;overflow:hidden;font-family:PJS,sans-serif;color:#fff;background:#fff}
.blok{position:absolute;left:0;width:${W}px}
.grain{position:absolute;left:0;top:0;width:${W}px;height:${H}px;opacity:.2;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,${grain}")}
.logo{position:absolute;left:90px;top:80px;width:210px}
.ikon{position:absolute;right:90px;bottom:70px;width:56px}
.txt{position:absolute;left:90px;right:90px;top:${A ? PH + 140 : 230}px;font-size:${UKURAN_TEKS}px;line-height:1.5;font-weight:400}
.txt b{font-weight:700}
.txt ul{margin:14px 0 0 44px}
.txt li{margin-bottom:6px}
</style></head><body>
${grad}${putih}${foto}${shade}
<div class="grain"></div>
<img class="logo" src="../../assets/logo_zentrik_with_text_white.png">
<div class="txt">${isi(s)}</div>
<img class="ikon" src="../../assets/logo_zentrik_white.png">
</body></html>`;
}

// ---------- render ----------
const daftar = [...c.slides, { tipe: "teks", teks: c.penutup.teks }];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });

for (let i = 0; i < daftar.length; i++) {
  const no = i + 2;
  if (!fs.existsSync(`output/foto/foto-${no}.jpg`)) {
    console.error(`Foto output/foto/foto-${no}.jpg belum ada. Jalankan cari-foto.mjs dulu.`);
    process.exit(1);
  }
  const fileHtml = `output/html/slide-${no}.html`;
  fs.writeFileSync(fileHtml, html(daftar[i], no));
  await page.goto(pathToFileURL(path.resolve(fileHtml)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const png = await page.screenshot();
for (let k = 0; k < 5; k++) {
  try { fs.writeFileSync(`output/slide-${no}.png`, png); break; }
  catch (e) { if (k === 4) throw e; await new Promise((r) => setTimeout(r, 800)); }
}
  console.log(`slide ${no} -> output/slide-${no}.png`);
}

await browser.close();
console.log("\nSelesai. Cek folder output");