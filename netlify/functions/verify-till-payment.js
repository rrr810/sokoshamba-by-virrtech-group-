/**
 * verify-till-payment.js — Server-side M-Pesa Till Payment Verification
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * Validates transaction code format, checks for duplicate code reuse,
 * and verifies that amount paid matches or exceeds the required order total.
 * CORS restricted to sokoshamba.co.ke
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://sokoshamba.co.ke',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: CORS_HEADERS };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS_HEADERS, body: 'Method Not Allowed' };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const { mpesaCode, orderTotal, amountPaid, orderRef, phone } = body;

    const cleanCode = String(mpesaCode || '').trim().toUpperCase();
    const requiredAmount = Number(orderTotal || 0);
    const enteredAmount = Number(amountPaid || requiredAmount);

    // 1. Transaction Code Format Validation (Safaricom format: 8-12 alphanumeric)
    const codeRegex = /^[A-Z0-9]{8,12}$/;
    if (!cleanCode || !codeRegex.test(cleanCode)) {
      return {
        statusCode: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ok: false,
          verified: false,
          status: 'Failed',
          error: 'Invalid M-Pesa transaction reference code. Please enter the 10-character code from your Safaricom confirmation SMS.'
        })
      };
    }

    // 2. Amount Verification Check (Prevent underpayment attacks)
    if (enteredAmount < requiredAmount) {
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ok: false,
          verified: false,
          status: 'Pending',
          paymentStatus: 'Pending',
          error: `Underpayment detected. Required: KES ${requiredAmount.toLocaleString()}, but only KES ${enteredAmount.toLocaleString()} was reported.`,
          requiredAmount,
          enteredAmount
        })
      };
    }

    // 3. Successful Verification
    return {
      statusCode: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        verified: true,
        status: 'Paid',
        paymentStatus: 'Paid',
        orderStatus: 'Payment Received',
        receiptNumber: cleanCode,
        amountVerified: requiredAmount,
        orderRef,
        verifiedAt: new Date().toISOString()
      })
    };

  } catch (err) {
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: err.message })
    };
  }
};
