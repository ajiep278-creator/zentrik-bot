import "dotenv/config";

const t = process.env.TELEGRAM_BOT_TOKEN;
const c = process.env.TELEGRAM_CHAT_ID;
console.log("Token terbaca:", t ? "ya" : "TIDAK");
console.log("Chat ID terbaca:", c ? "ya" : "TIDAK");

let r = await (await fetch(`https://api.telegram.org/bot${t}/getMe`)).json();
console.log("Token valid:", r.ok ? "ya, bot @" + r.result.username : "TIDAK (" + r.description + ")");

r = await (
  await fetch(`https://api.telegram.org/bot${t}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: c, text: "Tes dari Zentrik: koneksi berhasil" }),
  })
).json();
console.log("Kirim pesan:", r.ok ? "berhasil, cek Telegram" : "GAGAL (" + r.description + ")");