// Vercel Serverless Function: validates visit/contact inquiries and delivers to configured destination.
// Configure one of:
//   1) GOOGLE_SHEET_WEBHOOK_URL (or FORM_WEBHOOK_URL)
//   2) RESEND_API_KEY + CONTACT_EMAIL (optional RESEND_FROM_EMAIL)
//   3) FORMSUBMIT_EMAIL
//   4) WHATSAPP_WEBHOOK_URL

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    // Spam protection: honeypot + minimum fill time
    if (body._gotcha && String(body._gotcha).trim() !== '') {
      return res.status(400).json({ ok: false, error: 'Spam check failed.' });
    }
    const elapsedMs = Date.now() - Number(body._ts || 0);
    if (!body._ts || Number.isNaN(elapsedMs) || elapsedMs < 1500) {
      return res.status(400).json({ ok: false, error: 'Please take a moment to fill out the form before submitting.' });
    }

    const name = String(body.name || '').trim();
    const rawPhone = String(body.phone || '').trim();
    const digits = rawPhone.replace(/\D/g, '');
    const email = String(body.email || '').trim();
    const branch = String(body.branch || '').trim();
    const wing = String(body.wing || '').trim();
    const room = String(body.room || '').trim();
    const message = String(body.message || '').trim();
    const formType = body.formType === 'contact' ? 'contact' : 'visit';

    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid full name (at least 2 characters).' });
    }
    if (digits.length < 10 || digits.length > 13) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid 10-digit phone or WhatsApp number.' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
    }
    if (formType === 'contact' && message.length < 5) {
      return res.status(400).json({ ok: false, error: 'Please include a short message (at least 5 characters).' });
    }

    const payload = {
      brand: 'Maa Jagdamba PG',
      formType,
      name,
      phone: rawPhone,
      email: email || 'Not provided',
      branch: branch || 'Not specified',
      wing: wing || 'Not specified',
      room: room || 'Not specified',
      message: message || 'Visit request',
      page: String(body.page || '/'),
      submittedAt: new Date().toISOString()
    };

    const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL || process.env.FORM_WEBHOOK_URL || process.env.WHATSAPP_WEBHOOK_URL;
    const resendKey = process.env.RESEND_API_KEY;
    const contactEmail = process.env.CONTACT_EMAIL;
    const formsubmitEmail = process.env.FORMSUBMIT_EMAIL;

    const deliveries = [];

    if (webhookUrl) {
      deliveries.push((async () => {
        const r = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!r.ok) throw new Error(`Webhook delivery failed (${r.status})`);
      })());
    }

    if (resendKey && contactEmail) {
      deliveries.push((async () => {
        const from = process.env.RESEND_FROM_EMAIL || 'Maa Jagdamba PG <onboarding@resend.dev>';
        const text = [
          `New ${formType === 'contact' ? 'Contact Inquiry' : 'Visit Request'} — Maa Jagdamba PG`,
          `Name: ${payload.name}`,
          `Phone: ${payload.phone}`,
          `Email: ${payload.email}`,
          `Branch: ${payload.branch}`,
          `Wing: ${payload.wing}`,
          `Room: ${payload.room}`,
          `Message: ${payload.message}`,
          `Page: ${payload.page}`,
          `Submitted: ${payload.submittedAt}`
        ].join('\n');
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'authorization': `Bearer ${resendKey}`,
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            from,
            to: [contactEmail],
            subject: `[Maa Jagdamba PG] ${formType === 'contact' ? 'Inquiry' : 'Visit Request'} from ${name}`,
            text
          })
        });
        if (!r.ok) throw new Error(`Email delivery failed (${r.status})`);
      })());
    }

    if (formsubmitEmail && !resendKey) {
      deliveries.push((async () => {
        const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(formsubmitEmail)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            _subject: `[Maa Jagdamba PG] ${formType === 'contact' ? 'Inquiry' : 'Visit Request'} from ${name}`,
            ...payload
          })
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok || data.success === 'false' || data.success === false) {
          throw new Error('FormSubmit delivery failed.');
        }
      })());
    }

    if (deliveries.length === 0) {
      return res.status(503).json({
        ok: false,
        error: 'Form delivery is not configured yet. Please add GOOGLE_SHEET_WEBHOOK_URL, RESEND_API_KEY + CONTACT_EMAIL, or FORMSUBMIT_EMAIL in Vercel environment variables.'
      });
    }

    await Promise.all(deliveries);
    return res.status(200).json({ ok: true, message: 'Your request has been sent successfully.' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err && err.message ? err.message : 'Unable to send your request right now. Please try again.'
    });
  }
}
