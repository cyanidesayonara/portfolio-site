/* Keys named in the walk's messages: "bark [E] to cheer" shows a keycap, or a gamepad's button. */
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

export const keycap = (k: string) => `<kbd class="kc${k.length > 2 ? ' wide' : ''}">${esc(k)}</kbd>`;

/** A message as HTML. Each key is wrapped with the space before it, so touch screens can leave it out. */
export const keyed = (text: string, name: (k: string) => string = (k) => k) =>
  esc(text).replace(/ ?\[([^\]]+)\]/g, (m, k) => `<span class="gk">${m[0] === ' ' ? ' ' : ''}${keycap(name(k))}</span>`);
