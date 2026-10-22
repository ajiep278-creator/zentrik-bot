import "dotenv/config";

const t = process.env.TELEGRAM_BOT_TOKEN;
const c = process.env.TELEGRAM_CHAT_ID ?? "";
console.log("Chat ID di .env sama dengan ID bot lo:", c === t.split(":")[0]);

const r = await (await fetch(`https://api.telegram.org/bot${t}/getUpdates`)).json();
if (!r.ok) { console.log("Gagal:", r.description); process.exit(1); }

const ketemu = new Map();
for (const u of r.result) {
  const m = u.message || u.edited_message;
  if (m) ketemu.set(m.chat.id, `${m.chat.type} | ${m.from?.first_name ?? "?"}${m.from?.is_bot ? " (BOT)" : ""}`);
}
if (ketemu.size === 0) console.log("Belum ada pesan masuk. Kirim 'halo' ke bot lo di Telegram, lalu jalankan lagi.");
for (const [id, info] of ketemu) console.log("Chat ID:", id, "->", info);