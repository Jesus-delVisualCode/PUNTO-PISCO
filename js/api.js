import { URL_SUPABASE, PUBLIC_KEY } from './config.js';

export async function api(table, params = {}, payload) {
  const url = new URL('/rest/v1/' + table, URL_SUPABASE);
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null) url.searchParams.set(key, String(val));
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {
      method: payload === undefined ? 'GET' : 'POST',
      headers: { apikey: PUBLIC_KEY, 'Content-Type': 'application/json' },
      ...(payload === undefined ? {} : {body: JSON.stringify(payload)}),
      signal: controller.signal, cache: 'no-store'
    });
    if (!response.ok) throw new Error(table + ': HTTP ' + response.status);
    return await response.json();
  } finally { clearTimeout(timeout); }
}

export const listColumns = 'id,titulo,slug,bajada,publicada_en,categoria_id,categoria,categoria_slug,localidad_id,localidad,localidad_slug,autor,imagen_portada_id,portada_storage,portada_url,portada_alt,destacada';
export const detailColumns = listColumns + ',cuerpo,fecha_hechos,meta_titulo,meta_descripcion,portada_creditos,portada_descripcion,subcategoria';
export const news = (p = {}, detail = false) => api('v_noticias_publicas', {
  select: detail ? detailColumns : listColumns, order: 'publicada_en.desc,id.desc', ...p
});
export const equal = value => 'eq.' + value;
export const ids = values => 'in.(' + values.join(',') + ')';
export function onlineURL(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try { const u = new URL(value); return ['http:','https:'].includes(u.protocol) ? u.href : null; }
  catch { return null; }
}
export function mediaURL(m) {
  const external = onlineURL(m?.url_externa ?? m?.portada_url);
  if (external) return external;
  const path = m?.ruta_storage ?? m?.portada_storage;
  if (typeof path === 'string' && path && !path.split('/').some(x => x === '..' || x === '.')) {
    return URL_SUPABASE + '/storage/v1/object/public/noticias-media/' + path.split('/').map(encodeURIComponent).join('/');
  }
  return null;
}
