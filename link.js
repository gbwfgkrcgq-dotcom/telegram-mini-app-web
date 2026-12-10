/* Личная ссылка: сфера и, если нужно, название едут прямо в адресе, сервер не нужен.
   Telegram пропускает в startapp только латиницу, цифры, _ и -, поэтому название кодируется в base64url. */
export const BOT = 'konstruktzhe_bot';
export const NAME_MAX = 40;
export const NICHES = {
  salon: 'Салон красоты', beauty: 'Бьюти-студия', mat: 'Стройматериалы', auto: 'Автосервис, детейлинг', tour: 'Туры и прокат',
  base: 'Базы отдыха, гостевые дома', fit: 'Фитнес и секции', food: 'Кафе и доставка', flower: 'Цветы и подарки', repair: 'Ремонт и мебель', other: 'Другое',
};
const clean = name => [...name.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, NAME_MAX).join('').trim();

export function encodeClient(niche, name) {
  const bytes = new TextEncoder().encode(clean(name));
  if (!bytes.length) return niche;
  return `${niche}-${btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

/* Испорченная ссылка не ломает страницу: клиент увидит обычный конструктор */
export function decodeClient(code) {
  const [, niche, data] = /^([a-z]+)(?:-([\w-]+))?$/.exec(code || '') || [];
  if (!niche || !Object.hasOwn(NICHES, niche)) return null;
  if (!data) return { niche, name: '' };
  try {
    const raw = atob(data.replaceAll('-', '+').replaceAll('_', '/'));
    const name = clean(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return name ? { niche, name } : null;
  } catch { return null; }
}
