import type { Allocation, Share } from '../lib/api';
import { percent } from '../lib/api';
export function Postcard({
  title = 'My crypto portfolio',
  publicPage = false,
  allocation,
  performance,
  isDemo,
  source,
  asOf,
}: {
  title?: string;
  publicPage?: boolean;
  allocation: Allocation[];
  performance?: number | null;
  isDemo: boolean;
  source: string;
  asOf?: string;
}) {
  return (
    <div className="postcard">
      <div className="postcard-top">
        <span className="postcard-brand">
          <img src="/favicon.svg" width="24" height="24" alt="" /> CryptoPatro
        </span>
        <span>PORTFOLIO POSTCARD</span>
      </div>
      <div className="postcard-heading">
        {publicPage ? <h1>{title}</h1> : <h3>{title || 'Untitled portfolio'}</h3>}
      </div>
      <div className="postcard-bars">
        {allocation.map((a) => (
          <div
            key={a.asset_id}
            style={{ flex: Math.max(a.pct, 0.5), background: a.color }}
            title={`${a.symbol} ${a.pct.toFixed(1)}%`}
          />
        ))}
      </div>
      <div className="postcard-allocation">
        {allocation.map((a) => (
          <div key={a.asset_id}>
            <span>
              <i style={{ background: a.color }} />
              {a.symbol}
            </span>
            <strong>
              {a.pct.toFixed(1)}
              <small>%</small>
            </strong>
          </div>
        ))}
      </div>
      {performance !== null && performance !== undefined && (
        <div className="postcard-performance">
          Unrealized return <strong>{percent(performance)}</strong>
          <small>Based on entered cost. Self-reported.</small>
        </div>
      )}
      <div className="postcard-footer">
        <span>
          {isDemo ? 'Sample portfolio' : 'Self-reported portfolio'}
          {source === 'sample'
            ? ' · Sample prices'
            : source === 'cached'
              ? ' · Cached prices'
              : ' · CoinGecko'}
          {asOf && (
            <>
              <br />
              Quotes:{' '}
              {new Date(asOf).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'UTC',
              })}{' '}
              UTC
            </>
          )}
        </span>
        <span>
          Built by
          <br />
          <a href="https://github.com/dorukgezici" target="_blank" rel="noreferrer">
            <b>Doruk Gezici ↗</b>
          </a>
        </span>
      </div>
    </div>
  );
}
export async function downloadPostcard(share: Share) {
  const response = await fetch(`/share/${encodeURIComponent(share.slug)}.png`);
  if (!response.ok) throw new Error('The postcard could not be downloaded. Please try again.');
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = 'my-cryptopatro-postcard.png';
  a.click();
  URL.revokeObjectURL(url);
}
