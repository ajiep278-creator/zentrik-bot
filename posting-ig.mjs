import "dotenv/config";
import fs from "fs";
import crypto from "crypto";
import sharp from "sharp";

const DRY = process.argv.includes("--dry");
const TOKEN = process.env.IG_ACCESS_TOKEN;
const CLOUD = process.env.CLOUDINARY_CLOUD_NAME;
const CKEY = process.env.CLOUDINARY_API_KEY;
const CSECRET = process.env.CLOUDINARY_API_SECRET;
const USERNAME = process.env.IG_USERNAME || "zentrik.id";
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TG_CHAT = process.env.TELEGRAM_CHAT_ID;

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

async function telegram(teks) {
  if (!TG_TOKEN || !TG_CHAT) return;
  try {
    await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TG_CHAT, text: teks.slice(0, 4000) }),
    });
  } catch {}
}

// panggilan ke Instagram, dengan percobaan ulang
async function ig(path, params = {}, method = "POST", retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const url = new URL(`https://graph.instagram.com/v26.0/${path}`);
      const opts = { method, headers: { Authorization: `Bearer ${TOKEN}` } };
      if (method === "POST") opts.body = new URLSearchParams(params);
      else for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
      const r = await fetch(url, opts);
      const j = await r.json();
      if (j.error) {
        const e = new Error(`${path}: ${j.error.message}`);
        e.kode = j.error.code;
        throw e;
      }
      return j;
    } catch (e) {
      if (e.kode === 190) throw new Error("Token Instagram tidak valid atau kedaluwarsa. Buat token baru.");
      if (i === retries) throw e;
      await tidur(5000);
    }
  }
}

// tunggu sampai container siap dipublikasikan
async function tunggu(id) {
  for (let i = 0; i < 36; i++) {
    const j = await ig(id, { fields: "status_code" }, "GET");
    if (j.status_code === "FINISHED") return;
    if (j.status_code === "ERROR" || j.status_code === "EXPIRED") throw new Error(`Container ${id} berstatus ${j.status_code}`);
    await tidur(4000);
  }
  throw new Error(`Container ${id} terlalu lama diproses`);
}

// unggah JPEG ke Cloudinary, hasilnya alamat publik
async function unggah(buf, publicId) {
  const timestamp = Math.floor(Date.now() / 1000);
  const tandatangan = crypto.createHash("sha1").update(`public_id=${publicId}&timestamp=${timestamp}${CSECRET}`).digest("hex");
  const form = new FormData();
  form.append("file", new Blob([buf], { type: "image/jpeg" }), `${publicId}.jpg`);
  form.append("api_key", CKEY);
  form.append("timestamp", String(timestamp));
  form.append("public_id", publicId);
  form.append("signature", tandatangan);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: "POST", body: form });
  const j = await r.json();
  if (!j.secure_url) throw new Error("Cloudinary gagal: " + JSON.stringify(j.error ?? j));
  return j.secure_url;
}

async function utama() {
  const wajib = { IG_ACCESS_TOKEN: TOKEN, CLOUDINARY_CLOUD_NAME: CLOUD, CLOUDINARY_API_KEY: CKEY, CLOUDINARY_API_SECRET: CSECRET };
  for (const [nama, nilai] of Object.entries(wajib)) if (!nilai) throw new Error(`${nama} belum diisi`);

  // pastikan token milik akun yang benar
  const me = await ig("me", { fields: "user_id,username" }, "GET");
  console.log("Akun Instagram:", me.username);
  if (me.username !== USERNAME) throw new Error(`Token ini milik @${me.username}, bukan @${USERNAME}. Posting dibatalkan.`);
  const uid = me.user_id ?? me.id;

  const slide = fs
    .readdirSync("output")
    .filter((f) => /^slide-\d+\.png$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  if (slide.length < 2) throw new Error("Slide kurang dari 2, carousel tidak bisa dibuat");
  const caption = (fs.existsSync("output/caption.txt") ? fs.readFileSync("output/caption.txt", "utf-8") : "").slice(0, 2200);

  // 1) PNG -> JPEG -> Cloudinary
  const stamp = Date.now();
  const alamat = [];
  for (const f of slide) {
    const jpg = await sharp(`output/${f}`).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
    alamat.push(await unggah(jpg, `zentrik/${stamp}-${f.replace(".png", "")}`));
    console.log("Diunggah:", f);
  }

  // 2) container tiap slide
  const anak = [];
  for (const u of alamat) {
    const c = await ig(`${uid}/media`, { image_url: u, is_carousel_item: "true" });
    anak.push(c.id);
  }
  for (const id of anak) await tunggu(id);

  // 3) container carousel
  const kar = await ig(`${uid}/media`, { media_type: "CAROUSEL", children: anak.join(","), caption });
  await tunggu(kar.id);

  if (DRY) {
    console.log("Mode --dry: semua siap, tidak diposting.");
    return;
  }

  // 4) publikasikan (tanpa percobaan ulang supaya tidak dobel posting)
  const pub = await ig(`${uid}/media_publish`, { creation_id: kar.id }, "POST", 0);
  let tautan = "(tautan tidak tersedia)";
  try {
    tautan = (await ig(pub.id, { fields: "permalink" }, "GET", 0)).permalink;
  } catch {}
  console.log("TAYANG:", tautan);
  await telegram(`Tayang di Instagram @${USERNAME}\n${tautan}`);
}

utama().catch(async (e) => {
  console.error("GAGAL posting:", e.message);
  await telegram(`Gagal posting ke Instagram: ${e.message}`);
  process.exit(1);
});
