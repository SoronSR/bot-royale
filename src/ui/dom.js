// Små hjælpere til skærmene. Tekst fra andre går altid gennem esc.
export const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]);
export const el = (h, p) => {
  const t = document.createElement('template');
  t.innerHTML = h.trim();
  const n = t.content.firstChild;
  p?.append(n);
  return n;
};
export const keep = {
  get: (k, or) => {
    try {
      return localStorage.getItem('botroyale.' + k) ?? or;
    } catch {
      return or;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem('botroyale.' + k, v);
    } catch {
      /* så husker vi det ikke */
    }
  },
};
