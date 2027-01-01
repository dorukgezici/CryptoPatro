import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronDown,
  Eye,
  EyeOff,
  LayoutGrid,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
  LoaderCircle,
  LockKeyhole,
  FlaskConical,
  ArrowDownUp,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';
import {
  api,
  ApiError,
  clearToken,
  errorMessage,
  trackEvent,
  getToken,
  money,
  percent,
  sourceLabel,
  type Holding,
  type Portfolio,
  type PriceAlert,
} from '../lib/api';
import { demoPortfolio } from '../lib/demo';
import { AllocationRing, PortfolioChart, Sparkline } from './charts';
import Modal from './Modal';
import Brand from './Brand';
import CoinIcon from './CoinIcon';
import { AlertModal, HoldingModal, ShareModal, CopilotPanel } from './PortfolioDialogs';
import '../styles/dialogs.css';

type View = 'overview' | 'holdings' | 'markets' | 'alerts';
type Dialog = 'holding' | 'share' | 'alert' | 'privacy' | 'patro' | null;
const nav = [
  { id: 'overview', label: 'Overview', title: 'Portfolio overview', icon: LayoutGrid },
  { id: 'holdings', label: 'Holdings', title: 'My holdings', icon: Wallet },
  { id: 'markets', label: 'Markets', title: 'Markets', icon: ChartNoAxesCombined },
  { id: 'alerts', label: 'Alerts', title: 'Price alerts', icon: Bell },
] as const;
function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">No cost basis</span>;
  return (
    <span className={'change ' + (value < 0 ? 'negative' : 'positive')}>
      {value < 0 ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
      {percent(value)}
    </span>
  );
}
const savedMask = 'cryptopatro.mask.v1';
export default function App() {
  const [portfolio, setPortfolio] = useState<Portfolio>(demoPortfolio);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invalidKey, setInvalidKey] = useState(false);
  const [toast, setToast] = useState('');
  const [view, setView] = useState<View>('overview');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [edit, setEdit] = useState<Holding | null>(null);
  const [selectedAsset, setSelectedAsset] = useState('bitcoin');
  const [hidden, setHidden] = useState(false);
  const [query, setQuery] = useState('');
  const [initialQuestion, setInitialQuestion] = useState('');
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [alertError, setAlertError] = useState('');
  const [alertLoading, setAlertLoading] = useState(false);
  const [demoOnly, setDemoOnly] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const notify = (message: string) => {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3800);
  };
  async function refresh(sample = demoOnly) {
    request.current?.abort();
    const abort = new AbortController();
    request.current = abort;
    setLoading(true);
    setError('');
    try {
      const next = await api<Portfolio>('/portfolio', {
        token: sample ? null : undefined,
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(45000)]),
      });
      if (abort.signal.aborted) return;
      setPortfolio(next);
      setReady(true);
      setInvalidKey(false);
      return next;
    } catch (e) {
      if (!abort.signal.aborted) {
        setError(errorMessage(e));
        setInvalidKey(e instanceof ApiError && e.status === 401);
      }
    } finally {
      if (!abort.signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    const url = new URL(location.href);
    const params = url.searchParams;
    const demo = params.has('demo');
    setDemoOnly(demo && !!getToken());
    try {
      setHidden(localStorage.getItem(savedMask) === 'true');
    } catch {}
    const initial = params.has('start') ? 'holding' : params.has('share') ? 'share' : null;
    function sync() {
      const match = nav.find((n) => location.hash === '#' + n.id);
      setView(match?.id ?? 'overview');
      setQuery(
        match?.id === 'markets' ? new URLSearchParams(location.search).get('asset') || '' : '',
      );
      setDialog(null);
    }
    sync();
    window.addEventListener('popstate', sync);

    if (initial || (demo && !getToken())) {
      if (!getToken()) params.delete('demo');
      params.delete('start');
      params.delete('share');
      history.replaceState(null, '', url);
    }
    void refresh(demo).then((p) => {
      if (p && initial === 'holding') openNew(p);
      else if (p && initial === 'share') setDialog('share');
    });
    return () => {
      window.removeEventListener('popstate', sync);

      request.current?.abort();
      clearTimeout(timer.current);
    };
  }, []);
  async function loadAlerts() {
    if (demoOnly || portfolio.is_demo || !getToken()) {
      setAlerts([]);
      return;
    }
    setAlertLoading(true);
    setAlertError('');
    try {
      setAlerts((await api<{ alerts: PriceAlert[] }>('/alerts')).alerts);
    } catch (e) {
      setAlertError(errorMessage(e));
    } finally {
      setAlertLoading(false);
    }
  }
  useEffect(() => {
    if (ready && view === 'alerts') void loadAlerts();
  }, [view, ready, demoOnly, portfolio.is_demo]);
  function navigate(next: View) {
    const url = new URL(location.href);
    url.searchParams.delete('asset');
    url.hash = next === 'overview' ? '' : next;
    if (url.href !== location.href) history.pushState(null, '', url);
    setView(next);
    setQuery('');
    setDialog(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openNew(p: Portfolio, id?: string) {
    if (p.is_demo && getToken()) {
      location.assign('/app');
      return;
    }
    const owned = p.is_demo ? [] : p.holdings;
    const asset = id || p.market.assets.find((a) => !owned.some((h) => h.asset_id === a.id))?.id;
    if (!asset) {
      navigate('holdings');
      notify('All six assets are tracked. Select a holding to edit it.');
      return;
    }
    setEdit(owned.find((h) => h.asset_id === asset) || null);
    setSelectedAsset(asset);
    setDialog('holding');
  }
  function addHolding(id?: string) {
    if (!usable) {
      void refresh();
      return;
    }
    if (portfolio.is_demo && !demoOnly)
      trackEvent('start_clicked', new URLSearchParams(location.search).get('ref') || undefined);
    openNew(portfolio, id);
  }
  function openAlert(id = 'bitcoin') {
    if (demoOnly) {
      location.assign('/app#alerts');
      return;
    }
    setSelectedAsset(id);
    setDialog('alert');
  }
  function ask(question = '') {
    setInitialQuestion(question);
    setDialog('patro');
  }
  function toggleMask() {
    setHidden(!hidden);
    try {
      localStorage.setItem(savedMask, String(!hidden));
    } catch {}
  }
  function clearFilter() {
    setQuery('');
    const u = new URL(location.href);
    u.searchParams.delete('asset');
    history.replaceState(null, '', u);
  }
  const balance = (n: number) => (hidden ? '••••••' : money(n));
  const needle = query.trim().toLowerCase();
  const matches = (a: { name: string; symbol: string; id: string; asset_id?: string }) =>
    [a.name, a.symbol, a.asset_id ?? a.id].some((k) => k.toLowerCase().includes(needle));
  const assets = portfolio.market.assets.filter(matches);
  const holdings = portfolio.holdings.filter(matches);
  const isAlerts = view === 'alerts';
  const overview = view === 'overview';
  const pnl = portfolio.profit_loss_pct;
  const current = nav.find((n) => n.id === view)!;
  const usable = ready && !invalidKey;
  const masking = (
    <button
      className="icon-button mask"
      aria-label={hidden ? 'Show balances' : 'Hide balances'}
      onClick={toggleMask}
    >
      {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );
  const held = portfolio.holdings.length > 0;
  const holdingAction = (h: Holding) => {
    if (!demoOnly) return addHolding(h.asset_id);
    navigate('markets');
    const url = new URL(location.href);
    url.searchParams.set('asset', h.symbol);
    history.replaceState(null, '', url);
    setQuery(h.symbol);
  };
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="desk">
          <Brand />
          <nav className="workspace-nav" aria-label="Portfolio navigation">
            {nav.map((n) => (
              <button
                key={n.id}
                aria-current={view === n.id ? 'page' : undefined}
                onClick={() => navigate(n.id)}
              >
                <n.icon size={17} />
                {n.label}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button className="ask" onClick={() => ask()} disabled={!usable}>
              <Sparkles size={16} />
              Ask Patro
            </button>
            <button
              className="workspace-picker"
              onClick={() => setDialog('privacy')}
              aria-label={portfolio.is_demo ? 'Demo workspace details' : 'My workspace details'}
            >
              <span>
                {portfolio.is_demo ? <FlaskConical size={17} /> : <LockKeyhole size={16} />}
              </span>
              <ChevronDown size={14} />
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="desk dashboard">
        <section className="welcome">
          <div>
            <div className="page-title">
              <h1>{current.title}</h1>
              {(ready || !loading) && portfolio.is_demo && (
                <button className="demo-badge" onClick={() => setDialog('privacy')}>
                  Demo portfolio
                </button>
              )}
            </div>
            <div className="freshness">
              {ready ? (
                <>
                  <i className={portfolio.market.source} />
                  {sourceLabel(portfolio.market.source)}
                  <span className="value-footer-time">
                    As of{' '}
                    {new Date(portfolio.market.as_of).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </>
              ) : loading ? (
                'Connecting…'
              ) : (
                'Offline preview'
              )}
              <button
                className="icon-button"
                disabled={loading}
                onClick={() => refresh()}
                aria-label="Refresh prices"
              >
                <RefreshCw size={14} className={loading ? 'spinning' : ''} />
              </button>
            </div>
          </div>
          <div className="workspace-actions">
            {isAlerts ? (
              <button
                className="button secondary"
                disabled={alertLoading || loading || !usable || (!alerts.length && !alertError)}
                onClick={() => Promise.all([loadAlerts(), refresh()])}
              >
                <RefreshCw size={16} className={alertLoading ? 'spinning' : ''} />
                Check prices
              </button>
            ) : (
              <button
                className="button secondary"
                disabled={!usable}
                onClick={() => setDialog('share')}
              >
                <Share2 size={16} />
                Share portfolio
              </button>
            )}
            <button
              className="button primary"
              disabled={!usable}
              onClick={() => (isAlerts ? openAlert() : addHolding())}
            >
              {demoOnly ? <ArrowRight size={18} /> : <Plus size={18} />}
              {demoOnly
                ? 'My portfolio'
                : isAlerts
                  ? 'Create alert'
                  : !portfolio.is_demo &&
                      portfolio.holdings.length === portfolio.market.assets.length
                    ? 'Manage holdings'
                    : 'Add holding'}
            </button>
          </div>
        </section>
        {error && (
          <div className="error-banner" role="alert">
            {error} {portfolio.is_demo ? 'Showing sample data.' : 'Showing the last saved view.'}
            <button
              onClick={async () => {
                if (invalidKey) {
                  clearToken();
                  setReady(false);
                  setAlerts([]);
                }
                await refresh();
              }}
            >
              {invalidKey ? 'Return to demo' : 'Try again'}
            </button>
          </div>
        )}
        {!ready && loading ? (
          <div className="panel waiting" role="status">
            <LoaderCircle className="spinning" />
            Loading your dashboard…
          </div>
        ) : (
          <>
            {overview && (
              <div className="overview-grid">
                <div className="panel value-panel">
                  <div className="key-metrics">
                    <section>
                      <h2>Portfolio value {masking}</h2>
                      <div className="big-value">{balance(portfolio.total_value)}</div>
                      <div className="metric-change">
                        <Change value={portfolio.change_24h_pct} />
                        {!hidden && (
                          <span>
                            {portfolio.change_24h >= 0 ? '+' : ''}
                            {money(portfolio.change_24h)}
                          </span>
                        )}
                        <span className="muted">24h est.</span>
                      </div>
                    </section>
                    <section>
                      <h2>Unrealized P&amp;L</h2>
                      {pnl !== null ? (
                        <>
                          <div className="pnl-number">
                            {!hidden && portfolio.profit_loss >= 0 ? '+' : ''}
                            {balance(portfolio.profit_loss)}
                          </div>
                          <div className="metric-change">
                            <Change value={pnl} />
                            <span className="muted">vs. cost</span>
                          </div>
                        </>
                      ) : (
                        <button
                          className="basis"
                          onClick={() => (held ? navigate('holdings') : addHolding())}
                        >
                          {held ? 'Add missing buy prices' : 'Add a holding'}{' '}
                          <ArrowRight size={15} />
                        </button>
                      )}
                    </section>
                  </div>
                  {hidden ? (
                    <div className="chart-empty">
                      <EyeOff size={24} />
                      <p>Balances hidden</p>
                      <span>Allocation percentages are still visible.</span>
                    </div>
                  ) : (
                    <PortfolioChart portfolio={portfolio} />
                  )}
                </div>
                <section className="panel allocation-panel">
                  <div className="section-heading">
                    <h2>Allocation</h2>
                    <button className="text-link" onClick={() => navigate('holdings')}>
                      Details <ArrowUpRight size={15} />
                    </button>
                  </div>
                  <AllocationRing allocation={portfolio.allocation} />
                  <div className="basis-total">
                    <span>{pnl === null ? 'Recorded cost' : 'Total cost basis'}</span>
                    <strong>{balance(portfolio.total_cost)}</strong>
                  </div>
                </section>
              </div>
            )}
            {(view === 'markets' || view === 'holdings') && (
              <div className="view-toolbar">
                <div className="search-input">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by name or symbol"
                    aria-label={'Search ' + view}
                  />
                  {query && (
                    <button aria-label="Clear search" onClick={clearFilter}>
                      <X size={16} />
                    </button>
                  )}
                </div>
                {view === 'holdings' ? (
                  <span>
                    Total {balance(portfolio.total_value)} {masking}
                  </span>
                ) : (
                  <span>
                    {assets.length} of {portfolio.market.assets.length} assets
                  </span>
                )}
              </div>
            )}
            {(overview || view === 'holdings') && (
              <HoldingsTable
                holdings={holdings}
                portfolio={portfolio}
                hidden={hidden}
                balance={balance}
                demoOnly={demoOnly}
                onEdit={holdingAction}
                onViewAll={overview ? () => navigate('holdings') : undefined}
                onAdd={() => addHolding()}
              />
            )}
            {overview && held && (
              <section className="panel insight">
                <Sparkles size={20} />
                <div>
                  <h2>{portfolio.insight.title}</h2>
                  <p>{portfolio.insight.description}</p>
                </div>
                <button
                  disabled={!usable}
                  className="button secondary"
                  onClick={() => ask('Explain my portfolio concentration.')}
                >
                  Explain this <ArrowUpRight size={15} />
                </button>
              </section>
            )}
            {view === 'holdings' && (
              <p className="method-note">
                Unrealized P&amp;L compares current value with the average price you entered. Fees,
                sales and taxes are excluded.
              </p>
            )}

            {view === 'markets' && (
              <>
                <div className="market-grid">
                  {assets.map((a) => {
                    const owned =
                      !portfolio.is_demo && portfolio.holdings.some((h) => h.asset_id === a.id);
                    return (
                      <article className="panel asset-card" key={a.id}>
                        <div className="asset-heading">
                          <CoinIcon symbol={a.symbol} />
                          <h2>{a.name}</h2>
                          <span>{a.symbol}</span>
                        </div>
                        <div className="market-price">
                          {money(a.price)}
                          <Change value={a.change_24h_pct} />
                          <small>24h</small>
                        </div>
                        <Sparkline values={a.sparkline} />
                        <div className="market-actions">
                          <small>7 day trend</small>
                          <button
                            className="icon-button"
                            disabled={!usable}
                            aria-label={demoOnly ? 'Open my alerts' : 'Set ' + a.symbol + ' alert'}
                            onClick={() => openAlert(a.id)}
                          >
                            <Bell size={16} />
                          </button>
                          <button
                            className="button secondary"
                            disabled={!usable}
                            onClick={() => addHolding(a.id)}
                          >
                            {demoOnly ? 'My portfolio' : owned ? 'Edit holding' : 'Add holding'}
                            {demoOnly ? (
                              <ArrowRight size={14} />
                            ) : owned ? (
                              <Pencil size={14} />
                            ) : (
                              <Plus size={16} />
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {!assets.length && (
                  <div className="panel empty-state">
                    <Search />
                    <h2>No matching assets</h2>
                    <button className="text-link" onClick={clearFilter}>
                      Clear search
                    </button>
                  </div>
                )}
                <p className="method-note">
                  {portfolio.market.notice} Prices are indicative. All amounts in USD.
                </p>
              </>
            )}
            {isAlerts && (
              <>
                {alertError && (
                  <p className="form-error" role="alert">
                    {alertError}
                  </p>
                )}
                {alertLoading && !alerts.length ? (
                  <div className="waiting" role="status">
                    Checking alerts…
                  </div>
                ) : alerts.length ? (
                  <section className="panel alerts-list" aria-label="Saved alerts">
                    {alerts.map((alert) => (
                      <article className="alert-row" key={alert.id}>
                        <CoinIcon symbol={alert.symbol} />
                        <div>
                          <h2>
                            {alert.symbol} goes {alert.direction}{' '}
                            {money(alert.target_price, alert.target_price < 0.01 ? 8 : 2)}
                          </h2>
                          <small>
                            {alert.triggered_at
                              ? 'Reached ' + new Date(alert.triggered_at).toLocaleString()
                              : 'Current quote ' +
                                money(
                                  portfolio.market.assets.find((a) => a.id === alert.asset_id)!
                                    .price,
                                )}
                          </small>
                        </div>
                        <span className={'alert-status ' + alert.status}>
                          {alert.status === 'triggered' ? <CheckCheck size={14} /> : <i />}
                          {alert.status}
                        </span>
                        <button
                          className="icon-button"
                          aria-label={'Delete ' + alert.symbol + ' alert'}
                          onClick={async () => {
                            try {
                              await api('/alerts/' + alert.id, { method: 'DELETE' });
                              await loadAlerts();
                              notify('Alert removed.');
                            } catch (e) {
                              setAlertError(errorMessage(e));
                            }
                          }}
                        >
                          <Trash2 size={17} />
                        </button>
                      </article>
                    ))}
                  </section>
                ) : (
                  <section className="panel empty-state">
                    <span className="empty-icon">
                      <Bell />
                    </span>
                    <h2>{demoOnly ? 'Alerts are personal' : 'No price alerts yet'}</h2>
                    <p>
                      {demoOnly
                        ? 'Open your portfolio to manage your price targets.'
                        : 'Pick a coin and a target. Check here to see if the price has crossed it.'}
                    </p>
                    <button
                      className="button primary"
                      disabled={!usable}
                      onClick={() => openAlert()}
                    >
                      {demoOnly ? 'Open my alerts' : 'Set a target'} <ArrowRight size={16} />
                    </button>
                  </section>
                )}
                <p className="method-note">
                  Alerts are checked when you open this tab or select Check prices. Only fresh
                  quotes can trigger an alert. There are no background notifications.
                </p>
              </>
            )}
          </>
        )}
        <footer className="dashboard-footer">
          <a href="/about">How it works</a>
          <a href="https://github.com/dorukgezici/CryptoPatro">
            Open source <ArrowUpRight size={13} />
          </a>
          <a href="https://github.com/dorukgezici" target="_blank" rel="noreferrer">
            Built by Doruk Gezici <ArrowUpRight size={13} />
          </a>
        </footer>
      </main>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      {dialog === 'holding' && (
        <HoldingModal
          holding={edit}
          assetId={selectedAsset}
          portfolio={portfolio}
          onClose={() => setDialog(null)}
          onSaved={async (message) => {
            setDialog(null);
            setEdit(null);
            clearFilter();
            if (view === 'markets') navigate('holdings');
            await refresh();
            notify(message);
          }}
        />
      )}
      {dialog === 'alert' && (
        <AlertModal
          initialAsset={selectedAsset}
          source={portfolio.market.source}
          assets={portfolio.market.assets}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null);
            navigate('alerts');
            await Promise.all([
              isAlerts && !portfolio.is_demo ? loadAlerts() : Promise.resolve(),
              refresh(),
            ]);
            notify('Price alert saved.');
          }}
        />
      )}
      {dialog === 'share' && <ShareModal portfolio={portfolio} onClose={() => setDialog(null)} />}
      {dialog === 'patro' && (
        <CopilotPanel
          initialQuestion={initialQuestion}
          portfolio={portfolio}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'privacy' && (
        <Modal
          title={portfolio.is_demo ? 'Demo portfolio' : 'Portfolio privacy'}
          onClose={() => setDialog(null)}
        >
          <div className="privacy-content">
            <ShieldCheck size={34} className="accent" />
            <p>
              {portfolio.is_demo
                ? 'These are sample holdings. Your own portfolio is separate from the demo.'
                : 'Your holdings are stored on the server. A private key on this browser gives you access.'}
            </p>
            <p>
              Clearing browser data removes access to saved holdings and alerts. There is no
              recovery or cross-device sync.
            </p>
            <a href="/about#methodology" className="text-link">
              How your data is used <ArrowUpRight size={15} />
            </a>
            {portfolio.is_demo ? (
              <button className="button primary" onClick={() => addHolding()}>
                {demoOnly ? 'Open my portfolio' : 'Start my portfolio'} <ArrowRight size={16} />
              </button>
            ) : (
              <a className="button secondary" href="/app?demo=1">
                View demo portfolio
              </a>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function HoldingsTable({
  demoOnly,
  holdings,
  portfolio,
  hidden,
  balance,
  onEdit,
  onViewAll,
  onAdd,
}: {
  demoOnly: boolean;
  holdings: Holding[];
  portfolio: Portfolio;
  hidden: boolean;
  balance: (n: number) => string;
  onEdit: (h: Holding) => void;
  onViewAll?: () => void;
  onAdd: () => void;
}) {
  const [sort, setSort] = useState<
    'value' | 'allocation_pct' | 'change_24h_pct' | 'price' | 'profit_loss'
  >('value');
  const [ascending, setAscending] = useState(false);
  const rows = holdings.toSorted((a, b) => {
    if (sort === 'profit_loss' && (a.profit_loss_pct === null || b.profit_loss_pct === null))
      return Number(a.profit_loss_pct === null) - Number(b.profit_loss_pct === null);
    return (a[sort] - b[sort]) * (ascending ? 1 : -1);
  });
  const header = (key: typeof sort, label: string, cls = '') => (
    <th
      className={cls}
      aria-sort={key === sort ? (ascending ? 'ascending' : 'descending') : 'none'}
    >
      <button
        onClick={() => {
          setSort(key);
          setAscending(sort === key ? !ascending : false);
        }}
      >
        {label}
        {sort === key ? (
          ascending ? (
            <ArrowUp size={12} />
          ) : (
            <ArrowDown size={12} />
          )
        ) : (
          <ArrowDownUp size={12} />
        )}
      </button>
    </th>
  );
  return (
    <section className="panel holdings-panel">
      <div className="section-heading">
        <h2>
          Holdings <span>{portfolio.holdings.length}</span>
        </h2>
        {onViewAll ? (
          <button className="text-link" onClick={onViewAll}>
            View all <ArrowRight size={15} />
          </button>
        ) : (
          <small>{portfolio.is_demo ? 'Sample quantities' : 'Select an asset to edit'}</small>
        )}
      </div>
      {rows.length ? (
        <table>
          <thead>
            <tr>
              <th>Asset</th>
              {header('price', 'Price', 'price')}
              {header('change_24h_pct', '24h', 'move')}
              {!onViewAll && <th className="qty">Quantity</th>}
              {header('value', 'Value')}
              {header('allocation_pct', 'Allocation', 'weight')}
              {onViewAll ? (
                <th className="trend">7d trend</th>
              ) : (
                header('profit_loss', 'P&L', 'profit')
              )}
              <th>
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => {
              const quantity = hidden
                ? '••••'
                : h.quantity.toLocaleString('en-US', { maximumFractionDigits: 12 });
              return (
                <tr key={h.id}>
                  <td>
                    <button className="asset-name" onClick={() => onEdit(h)}>
                      <CoinIcon symbol={h.symbol} />
                      <span>
                        <strong>{h.name}</strong>
                        <small>{h.symbol}</small>
                      </span>
                    </button>
                  </td>
                  <td className="price">{money(h.price)}</td>
                  <td className="move">
                    <Change value={h.change_24h_pct} />
                  </td>
                  {!onViewAll && (
                    <td className="qty">
                      {quantity} <small>{h.symbol}</small>
                    </td>
                  )}
                  <td className="amount">
                    <strong>{balance(h.value)}</strong>
                    <small className={onViewAll ? '' : 'mobile-qty'}>
                      {quantity} {h.symbol}
                    </small>
                  </td>
                  <td className="weight">
                    {h.allocation_pct.toFixed(1)}%
                    <div>
                      <i style={{ width: h.allocation_pct + '%', background: h.color }} />
                    </div>
                  </td>
                  {onViewAll ? (
                    <td className="trend">
                      <Sparkline values={h.sparkline} />
                    </td>
                  ) : (
                    <td className="profit">
                      {h.profit_loss_pct !== null && <strong>{balance(h.profit_loss)}</strong>}
                      <Change value={h.profit_loss_pct} />
                    </td>
                  )}
                  <td>
                    <button
                      className="icon-button row-action"
                      aria-label={
                        demoOnly
                          ? 'View ' + h.name + ' market'
                          : (portfolio.is_demo ? 'Add ' : 'Edit ') + h.name + ' holding'
                      }
                      onClick={() => onEdit(h)}
                    >
                      {demoOnly ? (
                        <ChartNoAxesCombined size={17} />
                      ) : portfolio.is_demo ? (
                        <Plus size={17} />
                      ) : (
                        <Pencil size={15} />
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="empty-state">
          <Wallet />
          <h3>{portfolio.holdings.length ? 'No matching holdings' : 'Start with what you own.'}</h3>
          {portfolio.holdings.length ? (
            <p>Try another name or symbol.</p>
          ) : (
            <button className="text-link" onClick={onAdd}>
              Add your first holding <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
