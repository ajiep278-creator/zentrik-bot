import "dotenv/config";
import fs from "fs";
import sharp from "sharp";

const KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!KEY) throw new Error("UNSPLASH_ACCESS_KEY belum diisi di .env");
const H = { Authorization: `Client-ID ${KEY}`, "Accept-Version": "v1" };

const c = JSON.parse(fs.readFileSync("data/carousel-hari-ini.json", "utf-8"));
fs.mkdirSync("output/foto", { recursive: true });

// nomor 1 = cover (portrait, memenuhi slide), sisanya landscape
const daftar = c.slides.map((s, i) => ({ no: i + 2, kata: s.kata_kunci_foto }));
daftar.push({ no: c.slides.length + 2, kata: c.penutup.kata_kunci_foto });
daftar.unshift({ no: 1, kata: c.cover.kata_kunci_visual });

const dipakai = new Set();
const kredit = [];

async function cari(kata, orientasi) {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(kata)}&per_page=15&orientation=${orientasi}&content_filter=high`;
  const r = await fetch(url, { headers: H });
  if (!r.ok) throw new Error(`Unsplash ${r.status}: ${await r.text()}`);
  const d = await r.json();
  return d.results.filter((p) => !dipakai.has(p.id));
}

for (const item of daftar) {
  const potret = item.no === 1;
  const o = potret ? "portrait" : "landscape";

  let hasil = await cari(item.kata, o);
  if (hasil.length === 0) hasil = await cari(item.kata.split(" ").slice(0, 2).join(" "), o);
  if (hasil.length === 0) hasil = await cari(potret ? "person portrait" : "calm sky", o);

  // cover: coba beberapa foto, ambil yang cukup terang; slide isi: ambil satu acak
  const kandidat = [...hasil].sort(() => Math.random() - 0.5).slice(0, potret ? 6 : 1);
  let pilih = null;
  for (const foto of kandidat) {
    const img = await fetch(`${foto.urls.raw}&w=1600&fit=max&q=85`);
    const buf = Buffer.from(await img.arrayBuffer());
    if (!potret) { pilih = { foto, buf }; break; }
    const st = await sharp(buf).stats();
    const terang = (st.channels[0].mean + st.channels[1].mean + st.channels[2].mean) / 3;
    console.log(`  kandidat cover (${foto.user.name}): kecerahan ${Math.round(terang)}`);
    if (!pilih || terang > pilih.terang) pilih = { foto, buf, terang };
    if (terang >= 95) break;
  }

  const { foto, buf } = pilih;
  dipakai.add(foto.id);

  // wajib dari Unsplash: catat bahwa foto ini dipakai/diunduh
  await fetch(foto.links.download_location, { headers: H });

  const file = `output/foto/foto-${item.no}.jpg`;
  await sharp(buf)
    .resize(potret ? 1080 : 1200, potret ? 1350 : 900, { fit: "cover" })
    .grayscale()
    .normalise()
    .linear(1.12, -10)
    .jpeg({ quality: 90 })
    .toFile(file);

  kredit.push({ no: item.no, fotografer: foto.user.name, link: foto.links.html });
  console.log(`slide ${item.no} | "${item.kata}" -> ${file} | foto: ${foto.user.name}`);
}

fs.writeFileSync("output/foto/kredit.json", JSON.stringify(kredit, null, 2));
console.log("\nSelesai. Cek folder output/foto");