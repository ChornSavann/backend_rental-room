const PaymentCompareModel = require("../model/paymentCompare.model");

function getMonthRange(ym) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(ym || "").trim());
    const now = new Date();
    const year = match ? Number(match[1]) : now.getFullYear();
    const month =
        match && Number(match[2]) >= 1 && Number(match[2]) <= 12
            ? Number(match[2])
            : now.getMonth() + 1;

    const currDate = new Date(year, month - 1, 1);
    const prevDate = new Date(year, month - 2, 1);

    const fmt = (d) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    return {
        currYm: fmt(currDate),
        prevYm: fmt(prevDate),
    };
}

exports.getPaymentCompare = async (req, res) => {
    try {
        const { currYm, prevYm } = getMonthRange(req.query.month);
        const rows = await PaymentCompareModel.findPaymentCompare(prevYm, currYm);

        return res.json({
            month: currYm,
            prev_month: prevYm,
            total: rows.length,
            data: rows,
        });
    } catch (err) {
        console.error("Payment Compare Error:", err);
        return res.status(500).json({
            message: "បរាជ័យក្នុងការទាញទិន្នន័យប្រៀបធៀបការបង់ប្រាក់",
        });
    }
};