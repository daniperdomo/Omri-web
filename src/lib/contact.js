export const WHATSAPP_NUMBER = '584249370299';
export const INSTAGRAM_HANDLE = '@omrivzla';
export const INSTAGRAM_URL = 'https://www.instagram.com/omrivzla/';
export const DEFAULT_CONTACT_MESSAGE = 'Hola, quisiera hacer una consulta.';

export function whatsappUrl(message = DEFAULT_CONTACT_MESSAGE) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
