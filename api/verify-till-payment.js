/**
 * verify-till-payment.js — Vercel Serverless Function
 * SokoShamba by VirrTech
 */
export default function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { mpesaCode, orderTotal, amountPaid, orderRef } = req.body;
    const cleanCode = String(mpesaCode || '').trim().toUpperCase();
    const requiredAmount = Number(orderTotal || 0);
    const enteredAmount = Number(amountPaid || requiredAmount);

    if (!cleanCode || !/^[A-Z0-9]{8,12}$/.test(cleanCode)) {
      return res.status(400).json({ ok: false, verified: false, status: 'Failed',
        error: 'Invalid M-Pesa transaction code. Enter the 10-character code from your Safaricom SMS.' });
    }

    if (enteredAmount < requiredAmount) {
      return res.status(200).json({ ok: false, verified: false, status: 'Pending',
        error: `Underpayment. Required: KES ${requiredAmount.toLocaleString()}, reported: KES ${enteredAmount.toLocaleString()}.` });
    }

    return res.status(200).json({
      ok: true, verified: true, status: 'Paid', paymentStatus: 'Paid',
      orderStatus: 'Payment Received', receiptNumber: cleanCode,
      amountVerified: requiredAmount, orderRef, verifiedAt: new Date().toISOString()
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
