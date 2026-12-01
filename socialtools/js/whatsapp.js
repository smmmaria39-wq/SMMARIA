// WhatsApp utilities
export function generateWhatsAppLink(phone, message = "") {
    const cleanPhone = String(phone).replace(/\\D/g, "");
    if (!/^\\d{7,15}$/.test(cleanPhone)) {
        throw new Error("Enter a valid phone number with country code.");
    }
    const query = encodeURIComponent(String(message));
    return query ? `https://wa.me/${cleanPhone}?text=${query}` : `https://wa.me/${cleanPhone}`;
}

export const formatWhatsAppMessage = text => String(text).trim();

export async function copyWhatsAppLink(phone, message = "") {
    const link = generateWhatsAppLink(phone, message);
    if (!navigator.clipboard) throw new Error("Clipboard access is not supported.");
    await navigator.clipboard.writeText(link);
    return link;
}
