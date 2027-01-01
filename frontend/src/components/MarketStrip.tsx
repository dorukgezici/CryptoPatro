import { useState, useEffect } from 'react';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { api, money, percent, sourceLabel, type Market } from '../lib/api';
import { demoPortfolio } from '../lib/demo';
import CoinIcon from './CoinIcon';
import { Sparkline } from './charts';
export default function MarketStrip() {
  const [market, setMarket] = useState(demoPortfolio.market);
  useEffect(() => {
    const abort = new AbortController();
    api<Market>('/market', { token: null, signal: abort.signal })
      .then(setMarket)
      .catch(() => {});
    return () => abort.abort();
  }, []);
  return (
    <section className="market-band frame" aria-label="Market overview">
      <div className="band-label">
        <TrendingUp size={17} /> <h2>Market overview</h2>{' '}
        <span className={'market-label ' + market.source}>
          {sourceLabel(market.source)} · 24h change
        </span>
        <a href="/app#markets">
          All markets <ArrowRight size={15} />
        </a>
      </div>
      <div className="quotes">
        {market.assets
          .filter((a) => a.symbol !== 'USDC')
          .map((a) => (
            <a key={a.id} href={'/app?asset=' + a.id + '#markets'} className="quote">
              <div>
                <CoinIcon symbol={a.symbol} size="small" />
                <strong>{a.name}</strong>
                <small>{a.symbol}</small>
              </div>
              <div>
                <b>{money(a.price)}</b>
                <span className={a.change_24h_pct < 0 ? 'negative' : 'positive'}>
                  {percent(a.change_24h_pct)}
                </span>
              </div>
              <Sparkline
                values={a.sparkline.slice(-Math.max(2, Math.round(a.sparkline.length / 7)))}
                daily
                positive={a.change_24h_pct >= 0}
              />
            </a>
          ))}
      </div>
    </section>
  );
}
