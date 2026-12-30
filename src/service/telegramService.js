const axios = require("axios");

async function sendTelegramMessage(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("Missing TELEGRAM_BOT_TOKEN in .env");
  }
  if (!chatId) {
    throw new Error("Missing tenant telegram_chat_id");
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const res = await axios.post(url, {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
  });
  return res.data;
}

module.exports = { sendTelegramMessage };