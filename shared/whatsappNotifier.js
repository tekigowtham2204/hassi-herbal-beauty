// Server-side Meta WhatsApp Business Cloud API notifier
// Docs: https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages

function normalizeWaNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function isWhatsAppConfigured() {
  return Boolean(
    String(process.env.WHATSAPP_TOKEN || '').trim() &&
      String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
  );
}

export async function sendWhatsAppMessage({ to, text, templateName, templateParams = [] }) {
  if (!isWhatsAppConfigured()) {
    return { sent: false, reason: 'not_configured' };
  }

  const recipient = normalizeWaNumber(to);
  if (recipient.length < 11) {
    return { sent: false, reason: 'invalid_recipient' };
  }

  const token = String(process.env.WHATSAPP_TOKEN).trim();
  const phoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID).trim();
  const version = String(process.env.WHATSAPP_API_VERSION || 'v21.0').trim();
  const lang = String(process.env.WHATSAPP_TEMPLATE_LANG || 'en').trim();
  const endpoint = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

  const body = templateName
    ? {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: { code: lang },
          components: templateParams.length
            ? [
                {
                  type: 'body',
                  parameters: templateParams.map((p) => ({
                    type: 'text',
                    text: String(p ?? '').slice(0, 1000),
                  })),
                },
              ]
            : [],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: { preview_url: false, body: String(text || '').slice(0, 4000) },
      };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`[WhatsApp] Send failed (${res.status}):`, errText.slice(0, 300));
      return { sent: false, reason: `http_${res.status}` };
    }

    const data = await res.json().catch(() => ({}));
    return { sent: true, messageId: data?.messages?.[0]?.id || null };
  } catch (err) {
    console.error('[WhatsApp] Network error:', err instanceof Error ? err.message : err);
    return { sent: false, reason: 'network_error' };
  }
}

export function notifyOwnerNewBooking(booking, salonConfig) {
  if (!isWhatsAppConfigured()) return;
  const ownerTo = process.env.WHATSAPP_OWNER_TO || salonConfig?.whatsappNumber || '918341725726';
  const templateName = String(process.env.WHATSAPP_BOOKING_TEMPLATE || '').trim();
  const text = [
    `New Booking Alert — ${booking.id}`,
    `Customer: ${booking.customerName} (${booking.customerPhone})`,
    `When: ${booking.preferredDate} at ${booking.preferredSlot}`,
    `Services: ${booking.serviceSummary}`,
    `Total: ₹${booking.totalAmountInr}${booking.couponCode ? ` (Coupon: ${booking.couponCode})` : ''}`,
    booking.notes ? `Note: ${booking.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  void sendWhatsAppMessage({
    to: ownerTo,
    text,
    templateName: templateName || undefined,
    templateParams: [
      booking.id,
      booking.customerName,
      booking.customerPhone,
      `${booking.preferredDate} ${booking.preferredSlot}`,
      booking.serviceSummary,
      `₹${booking.totalAmountInr}`,
    ],
  });

  if (process.env.WHATSAPP_NOTIFY_CUSTOMER === 'true') {
    const custText = `Namaste ${booking.customerName}! Your booking request ${booking.id} at ${
      salonConfig?.salonName || 'Hassi Herbal Beauty'
    } for ${booking.preferredDate} at ${booking.preferredSlot} has been received (Est. ₹${
      booking.totalAmountInr
    }). We will confirm shortly.`;
    void sendWhatsAppMessage({ to: booking.customerPhone, text: custText });
  }
}

// Optional: webhook verification token for two-way WhatsApp booking bot
export function handleIncomingWhatsAppText({ from, text, salonConfig, origin }) {
  const cleanText = String(text || '').trim().toLowerCase();
  const salonName = salonConfig?.salonName || 'Hassi Herbal Beauty';
  const hours = salonConfig?.hoursDisplay || '9:30 AM – 8:00 PM';
  const address = salonConfig?.addressLine || 'Venkatarayapuram, Near Rashtrapati Road, Tanuku 534211';

  if (cleanText.includes('price') || cleanText.includes('rate') || cleanText.includes('menu')) {
    return `Namaste from ${salonName}!\n\nQuick Prices:\n• Eyebrow Threading: ₹40\n• Upper Lip: ₹30\n• Herbal Facials: from ₹249\n• Telugu Bridal HD Makeup: ₹8,999 (free trial)\n\nFull live menu: ${origin}/services`;
  }
  if (cleanText.includes('hour') || cleanText.includes('time') || cleanText.includes('open') || cleanText.includes('address') || cleanText.includes('location')) {
    return `${salonName} (100% Ladies-Only)\nHours: ${hours}\nAddress: ${address}\nBook slot: ${origin}/book`;
  }
  if (cleanText.includes('shop') || cleanText.includes('product') || cleanText.includes('oil') || cleanText.includes('ubtan')) {
    return `Shop pure herbal skincare & haircare:\n${origin}/shop\n\nChoose "Free In-Salon Pickup (Tanuku)" for a FREE eyebrow threading voucher (₹40)!`;
  }
  if (cleanText.includes('bridal') || cleanText.includes('mugurtham') || cleanText.includes('makeup')) {
    return `Signature Telugu Mugurtham Bridal HD Makeup (₹8,999) includes free trial, Kanjeevaram draping & Poola Jada.\nDetails: ${origin}/bridal-makeup-tanuku\nBook trial: ${origin}/book`;
  }

  return `Namaste! Welcome to ${salonName} (Tanuku — 100% Ladies-Only).\n\nReply with:\n• *BOOK* — Reserve your appointment online\n• *PRICES* — Live price menu\n• *BRIDAL* — Telugu Mugurtham bridal packages\n• *SHOP* — Herbal skincare & haircare\n• *HOURS* — Address & timings\n\nQuick Book Link: ${origin}/book`;
}

export function notifyOwnerNewOrder(order, salonConfig) {
  if (!isWhatsAppConfigured()) return;
  const ownerTo = process.env.WHATSAPP_OWNER_TO || salonConfig?.whatsappNumber || '918341725726';
  const templateName = String(process.env.WHATSAPP_ORDER_TEMPLATE || '').trim();
  const modeLabel =
    order.fulfillmentMethod === 'salon_pickup'
      ? 'Free In-Salon Pickup (FREE Threading Perk)'
      : order.fulfillmentMethod === 'local_cod'
        ? 'Local COD'
        : 'WhatsApp UPI';
  const text = [
    `New Herbal Order — ${order.id}`,
    `Customer: ${order.customerName} (${order.customerPhone})`,
    `Items: ${order.itemsSummary}`,
    `Mode: ${modeLabel}`,
    `Address: ${order.deliveryAddress}`,
    `Total: ₹${order.totalAmountInr}`,
  ].join('\n');

  void sendWhatsAppMessage({
    to: ownerTo,
    text,
    templateName: templateName || undefined,
    templateParams: [
      order.id,
      order.customerName,
      order.customerPhone,
      order.itemsSummary,
      modeLabel,
      `₹${order.totalAmountInr}`,
    ],
  });

  if (process.env.WHATSAPP_NOTIFY_CUSTOMER === 'true') {
    const custText = `Namaste ${order.customerName}! Your herbal order ${order.id} (${order.itemsSummary}) totaling ₹${order.totalAmountInr} has been received at ${
      salonConfig?.salonName || 'Hassi Herbal Beauty'
    }. Mode: ${modeLabel}.`;
    void sendWhatsAppMessage({ to: order.customerPhone, text: custText });
  }
}
