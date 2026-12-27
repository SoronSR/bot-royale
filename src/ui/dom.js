// Små hjælpere til skærmene. Tekst fra andre går altid gennem esc.
export const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]);
export const el = (h, p) => {
  const t = document.createElement('template');
  t.innerHTML = h.trim();
  const n = t.content.firstChild;
  p?.append(n);
  return n;
};
// Tegner et panel om, men rører kun det, der er ændret. Så bliver en åben menu stående, når der kommer nyt fra serveren.
const sign = (n) => `${n.nodeName}.${n.className || ''}`;
export const draw = (at, html) => {
  const t = document.createElement('template');
  t.innerHTML = html;
  patch(at, t.content);
};
function patch(old, now) {
  let a = old.firstChild;
  for (const b of [...now.childNodes]) {
    let same = a;
    while (same && sign(same) !== sign(b)) same = same.nextSibling;
    if (!same) {
      old.insertBefore(b, a);
      continue;
    }
    while (a !== same) {
      const gone = a;
      a = a.nextSibling;
      gone.remove();
    }
    a = same.nextSibling;
    if (b.nodeType !== 1) {
      if (same.data !== b.data) same.data = b.data;
      continue;
    }
    for (const { name } of [...same.attributes]) if (!b.hasAttribute(name)) same.removeAttribute(name);
    for (const { name, value } of b.attributes) if (same.getAttribute(name) !== value) same.setAttribute(name, value);
    patch(same, b);
    if (b.nodeName === 'SELECT' && same.value !== b.value) same.value = b.value;
    if (b.nodeName === 'INPUT') same.checked = b.checked;
  }
  while (a) {
    const gone = a;
    a = a.nextSibling;
    gone.remove();
  }
}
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
