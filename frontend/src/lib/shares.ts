import type { Share } from './api';
export async function getPublicShare(
  slug: string,
): Promise<{ share: Share | null; status: number }> {
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(slug)) return { share: null, status: 404 };
  try {
    const response = await fetch(
      `${(process.env.BACKEND_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')}/api/shares/${encodeURIComponent(slug)}`,
      { signal: AbortSignal.timeout(8_000), redirect: 'error' },
    );
    if (!response.ok) return { share: null, status: response.status === 404 ? 404 : 503 };
    return { share: (await response.json()) as Share, status: 200 };
  } catch {
    return { share: null, status: 503 };
  }
}
export function escapeXml(text: string) {
  return text.replace(
    /[<>&'"\u0000-\u001f]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] || '',
  );
}
export function postcardSvg(share: Share, background: string): string {
  // Budget enough space even for a 60-character title with no word breaks.
  const letters = Array.from(share.title);
  const lines: string[] = [];
  while (letters.length) {
    const limit = 22;
    const space = letters.slice(0, limit + 1).lastIndexOf(' ');
    const count =
      letters.length > limit && space >= Math.max(10, letters.length - (2 - lines.length) * limit)
        ? space
        : limit;
    lines.push(letters.splice(0, count).join('').trim());
    if (letters[0] === ' ') letters.shift();
  }
  const heading = lines
    .map((line, i) => {
      const y = 232 + (i - (lines.length - 1) / 2) * 60;
      const width = Array.from(line).reduce(
        (sum, c) =>
          sum +
          (/[MW@%]/.test(c) ? 1.15 : c.codePointAt(0)! > 255 ? 1.1 : /[A-Z]/.test(c) ? 0.84 : 0.7),
        0,
      );
      return `<text x="60" y="${y}" fill="#ffffff" font-size="${Math.min(56, Math.floor(638 / width))}" font-weight="bold">${escapeXml(line)}</text>`;
    })
    .join('');
  let offset = 60;
  const segments = share.allocation
    .map((a, i) => {
      const w = (1080 * a.pct) / 100;
      const color = /^#[a-fA-F0-9]{6}$/.test(a.color) ? a.color : '#ff762f';
      const x = 60 + i * 180;
      const item = `<rect x="${offset.toFixed(2)}" y="346" width="${Math.max(w - 4, 0).toFixed(2)}" height="25" rx="6" fill="${color}"/>
    <circle cx="${x + 7}" cy="413" r="7" fill="${color}"/><text x="${x + 25}" y="420" fill="#d2d2d6" font-size="21">${escapeXml(a.symbol)}</text>
    <text x="${x}" y="472" fill="white" font-size="38">${a.pct.toFixed(1)}%</text>`;
      offset += w;
      return item;
    })
    .join('');
  const source =
    share.data_source === 'sample'
      ? 'Sample prices'
      : share.data_source === 'cached'
        ? 'Cached prices'
        : 'CoinGecko';
  const gain = share.profit_loss_pct;
  const note =
    gain === null ? '' : ' · Unrealized return ' + (gain >= 0 ? '+' : '') + gain.toFixed(2) + '%';
  const stamp = escapeXml(new Date(share.as_of).toISOString().replace('T', ' ').slice(0, 16));
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630">
  <defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#09090b" stop-opacity=".65"/><stop offset=".35" stop-color="#09090b" stop-opacity="0"/><stop offset="1" stop-color="#09090b"/></linearGradient>
  <clipPath id="disc"><circle cx="20" cy="20" r="19"/></clipPath></defs>
  <rect width="1200" height="630" fill="#09090b"/><image width="1200" height="490" xlink:href="${background}"/><rect width="1200" height="490" fill="url(#shade)"/>
  <g font-family="DejaVu Sans,Arial,sans-serif" fill="#ffffff">
  <g transform="translate(60,44) rotate(-32,20,20)" clip-path="url(#disc)" fill="#ff762f"><path d="M0 0h40v17H0zM0 19h40v5H0zM0 27h40v4H0zM0 34h40v4H0z"/></g>
  <text x="112" y="75" font-weight="bold" font-size="30">CryptoPatro</text>
  <text x="1140" y="72" font-size="18" letter-spacing="3" text-anchor="end">PORTFOLIO POSTCARD</text>
  ${heading}${segments}
  <path d="M60 514H1140" stroke="#424248"/>
  <g font-size="19" fill="#c4c4ca"><text x="60" y="558">${share.is_demo ? 'Sample portfolio' : 'Self-reported portfolio'} · ${source}${note}</text>
  <text x="60" y="591">Quotes ${stamp} UTC</text>
  <text x="1140" y="558" text-anchor="end" fill="#ffffff">Built by Doruk Gezici</text>
  <text x="1140" y="591" text-anchor="end">github.com/dorukgezici</text></g></g></svg>`;
}
