import "dotenv/config";
import fs from "fs";

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT = process.env.TELEGRAM_CHAT_ID;
if (!TOKEN || !CHAT) throw new Error("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diisi di .env");

const api = (m) => `https://api.telegram.org/bot${TOKEN}/${m}`;

const slide = fs
  .readdirSync("output")
  .filter((f) => /^slide-\d+\.png$/.test(f))
  .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
if (slide.length === 0) throw new Error("Tidak ada slide di folder output. Jalankan jalan.mjs dulu.");

// 1) kirim semua slide sebagai satu album
const form = new FormData();
form.append("chat_id", CHAT);
form.append("media", JSON.stringify(slide.map((f, i) => ({ type: "photo", media: `attach://s${i}` }))));
slide.forEach((f, i) => form.append(`s${i}`, new Blob([fs.readFileSync(`output/${f}`)], { type: "image/png" }), f));

let r = await fetch(api("sendMediaGroup"), { method: "POST", body: form });
let j = await r.json();
if (!j.ok) throw new Error("Gagal kirim album: " + JSON.stringify(j));

// 2) kirim caption sebagai pesan terpisah (mudah disalin)
const topik = JSON.parse(fs.readFileSync("data/topik-hari-ini.json", "utf-8"));
const caption = fs.existsSync("output/caption.txt") ? fs.readFileSync("output/caption.txt", "utf-8") : "(caption belum ada)";
const teks = `Zentrik | ${topik.pilar}: ${topik.topik}\n\n${caption}`.slice(0, 4000);

r = await fetch(api("sendMessage"), {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ chat_id: CHAT, text: teks }),
});
j = await r.json();
if (!j.ok) throw new Error("Gagal kirim caption: " + JSON.stringify(j));

console.log(`Terkirim ke Telegram: ${slide.length} slide + caption`);