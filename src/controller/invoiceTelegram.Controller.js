// controllers/invoiceTelegramController.js
const axios = require("axios");
const db = require("../config/db"); // ប្តូរតាម db connection របស់អ្នក

exports.sendInvoiceToTelegram = async (req, res) => {
    try {
        const { id } = req.params;
        const { caption } = req.body || {};

        const botToken = process.env.TELEGRAM_BOT_TOKEN;
        if (!botToken) {
            return res.status(500).json({
                message: "មិនទាន់បានកំណត់ TELEGRAM_BOT_TOKEN ក្នុង file .env ទេ",
            });
        }

        const [rows] = await db.promise().query(
            `SELECT i.*, t.name_kh, t.telegram_chat_id, r.room_number
                FROM invoices i
                JOIN contracts c ON i.contract_id = c.contract_id
                JOIN tenants t ON c.tenant_id = t.id
                JOIN rooms r ON c.room_id = r.room_id
                WHERE i.invoice_id = ?`,
            [id]
        );

        const inv = rows[0];
        if (!inv) {
            return res.status(404).json({ message: "រកមិនឃើញវិក្កយបត្រទេ" });
        }
        if (!inv.telegram_chat_id) {
            return res.status(400).json({
                message: `អ្នកជួល ${inv.name_kh} (បន្ទប់ ${inv.room_number}) មិនទាន់មាន Telegram Chat ID ទេ`,
            });
        }

        const total = Number(inv.total_amount || 0);
        const paid = Number(inv.paid_amount || 0);
        const remaining = Math.max(0, total - paid);
        const otherFee = Number(inv.other_fee || 0);
        const discount = Number(inv.discount || 0);

        const lines = [
            `🧾 <b>វិក្កយបត្រប្រចាំខែ</b>`,
            `━━━━━━━━━━━━━━━━`,
            `លេខវិក្កយបត្រ: <b>${inv.invoice_no}</b>`,
            `បន្ទប់: <b>${inv.room_number}</b>`,
            `អ្នកជួល: <b>${inv.name_kh}</b>`,
            `សម្រាប់ខែ: <b>${String(inv.billing_month || "").slice(0, 7)}</b>`,
            `━━━━━━━━━━━━━━━━`,
            `ថ្លៃបន្ទប់: $${Number(inv.room_fee || 0).toFixed(2)}`,
            `ថ្លៃភ្លើង: $${Number(inv.electric_fee || 0).toFixed(2)}`,
            `ថ្លៃទឹក: $${Number(inv.water_fee || 0).toFixed(2)}`,
            `ថ្លៃសំរាម: $${Number(inv.trash_fee || 0).toFixed(2)}`,
            `WiFi: $${Number(inv.wifi_fee || 0).toFixed(2)}`,
        ];

        if (otherFee > 0) lines.push(`ថ្លៃផ្សេងៗ: $${otherFee.toFixed(2)}`);
        if (discount > 0) lines.push(`បញ្ចុះតម្លៃ: -$${discount.toFixed(2)}`);

        lines.push(
            `━━━━━━━━━━━━━━━━`,
            `💰 <b>សរុបត្រូវបង់: $${total.toFixed(2)}</b>`,
            `✅ បានបង់: $${paid.toFixed(2)}`,
            `❗ នៅខ្វះ: $${remaining.toFixed(2)}`
        );

        const messageText = caption || lines.join("\n");

        // 2. ផ្ញើសារទៅ Telegram
        await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            chat_id: inv.telegram_chat_id,
            text: messageText,
            parse_mode: "HTML",
        });

        return res.json({ message: "បានផ្ញើវិក្កយបត្រទៅ Telegram ដោយជោគជ័យ!" });
    } catch (err) {
        console.error("Telegram Error:", err?.response?.data || err.message);
        return res.status(500).json({
            message: err?.response?.data?.description || "បរាជ័យក្នុងការផ្ញើទៅ Telegram",
        });
    }
};