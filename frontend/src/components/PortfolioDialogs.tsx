import { useState, useRef, useEffect, type SubmitEvent } from 'react';
import {
  ArrowUpRight,
  Bell,
  Check,
  Copy,
  Download,
  ExternalLink,
  LoaderCircle,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  api,
  getToken,
  saveToken,
  errorMessage,
  trackEvent,
  money,
  sourceLabel,
  type Asset,
  type Holding,
  type Portfolio,
  type Share,
  type ChatReply,
} from '../lib/api';
import CoinIcon from './CoinIcon';
import Modal from './Modal';
import { Postcard, downloadPostcard } from './Postcard';
async function ensureSession() {
  const existing = getToken();
  if (existing) return existing;
  // Check storage before creating a portfolio, so a blocked browser cannot silently lose access.
  localStorage.setItem('cryptopatro.storage-test', '1');
  localStorage.removeItem('cryptopatro.storage-test');
  const referral = new URLSearchParams(window.location.search).get('ref');
  const session = await api<{ token: string }>('/session', {
    method: 'POST',
    body: { seed_demo: false, ...(referral ? { referral } : {}) },
    token: null,
  });
  saveToken(session.token);
  return session.token;
}

export function HoldingModal({
  holding,
  assetId,
  portfolio,
  onClose,
  onSaved,
}: {
  holding: Holding | null;
  assetId: string;
  portfolio: Portfolio;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState(holding?.asset_id || assetId);
  const [quantity, setQuantity] = useState(holding?.quantity.toString() || '');
  const [cost, setCost] = useState(holding?.avg_cost ? holding.avg_cost.toString() : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const asset = portfolio.market.assets.find((a) => a.id === selected)!;
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const token = await ensureSession();
      await api(holding ? `/holdings/${holding.id}` : '/holdings', {
        method: holding ? 'PATCH' : 'POST',
        token,
        body: {
          ...(holding ? {} : { asset_id: selected }),
          quantity: Number(quantity),
          avg_cost: Number(cost),
        },
      });
      await onSaved(holding ? 'Holding updated.' : 'Holding added.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api(`/holdings/${holding!.id}`, { method: 'DELETE' });
      await onSaved('Holding removed.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        holding
          ? `Edit ${holding.name}`
          : portfolio.is_demo
            ? 'Add your first holding'
            : 'Add a holding'
      }
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={submit}>
        <p className="form-intro">
          {holding
            ? 'Update your quantity or average purchase price.'
            : 'Enter the amount you own. No wallet access needed.'}
        </p>
        <label>
          Asset
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            disabled={!!holding}
          >
            {portfolio.market.assets
              .filter(
                (a) =>
                  !!holding ||
                  portfolio.is_demo ||
                  !portfolio.holdings.some((h) => h.asset_id === a.id),
              )
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.symbol})
                </option>
              ))}
          </select>
        </label>
        <div className="selected-quote">
          <CoinIcon symbol={asset.symbol} size="small" />
          <span>{asset.name}</span>
          <strong>{money(asset.price)}</strong>
          <small>{sourceLabel(portfolio.market.source)}</small>
        </div>
        <label>
          How much do you own?
          <div className="input-with-suffix">
            <input
              type="number"
              min="0.00000001"
              max="1000000000000"
              step="any"
              placeholder="0.00"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              autoFocus
            />
            <span>{asset.symbol}</span>
          </div>
        </label>
        <label>
          Average buy price per coin
          <div className="input-with-suffix">
            <input
              type="number"
              min="0"
              max="1000000000"
              step="any"
              placeholder="Optional"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
            <span>USD</span>
          </div>
          <small>Leave blank if unknown. We’ll hide returns until you add a buy price.</small>
        </label>
        {quantity && Number(quantity) > 0 && (
          <div className="estimate-row">
            <span>Estimated current value</span>
            <strong>{money(Number(quantity) * asset.price)}</strong>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button primary full-width" disabled={busy} type="submit">
          {busy ? <LoaderCircle className="spinning" size={17} /> : <Plus size={17} />}
          {holding ? 'Save changes' : 'Add to my portfolio'}
        </button>
        {portfolio.is_demo && (
          <p className="form-footnote">
            <ShieldCheck size={14} />
            Saved on the server. Clearing browser data removes access.
          </p>
        )}
        {holding && (
          <div className="delete-zone">
            {deleting ? (
              <>
                <span>Remove this holding?</span>
                <button type="button" className="danger-link" disabled={busy} onClick={remove}>
                  Yes, remove
                </button>
                <button type="button" className="text-link" onClick={() => setDeleting(false)}>
                  Keep it
                </button>
              </>
            ) : (
              <button type="button" className="danger-link" onClick={() => setDeleting(true)}>
                <Trash2 size={14} />
                Remove holding
              </button>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

export function AlertModal({
  initialAsset,
  source,
  assets,
  onClose,
  onSaved,
}: {
  initialAsset: string;
  source: string;
  assets: Asset[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [assetId, setAssetId] = useState(initialAsset);
  const quote = assets.find((a) => a.id === assetId)!;
  const [direction, setDirection] = useState('above');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const token = await ensureSession();
      await api('/alerts', {
        method: 'POST',
        token,
        body: { asset_id: assetId, direction, target_price: Number(target) },
      });
      await onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Create price alert" onClose={onClose}>
      <form onSubmit={submit} className="modal-form">
        <p className="form-intro">Set a target for one coin in US dollars.</p>
        <label>
          Watch this asset
          <select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
            {assets.map((a) => (
              <option value={a.id} key={a.id}>
                {a.name} ({a.symbol})
              </option>
            ))}
          </select>
        </label>
        <div className="selected-quote">
          <CoinIcon size="small" symbol={quote.symbol} />
          {quote.symbol}
          <strong>{money(quote.price)}</strong>
          <small>{sourceLabel(source)}</small>
        </div>
        <label>
          When the price goes
          <select value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="above">Above</option>
            <option value="below">Below</option>
          </select>
        </label>
        <label>
          Target price (USD)
          <input
            required
            autoFocus
            min="0.00000001"
            max="1000000000"
            type="number"
            step="any"
            placeholder="e.g. 75000"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button primary full-width" disabled={busy}>
          {busy ? <LoaderCircle size={17} className="spinning" /> : <Bell size={17} />}Create price
          alert
        </button>
        <p className="form-footnote">
          {source === 'coingecko'
            ? 'Checked when you open Alerts. No push or email notifications.'
            : 'You can save this alert now. It will only trigger on a fresh market quote.'}
        </p>
      </form>
    </Modal>
  );
}

export function ShareModal({ portfolio, onClose }: { portfolio: Portfolio; onClose: () => void }) {
  const [title, setTitle] = useState('My crypto portfolio');
  const [showReturn, setShowReturn] = useState(false);
  const [share, setShare] = useState<Share | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [previous, setPrevious] = useState<Share[]>([]);
  useEffect(() => {
    if (!portfolio.is_demo)
      api<{ shares: Share[] }>('/shares')
        .then((result) =>
          setPrevious((current) => [
            ...current,
            ...result.shares.filter((s) => !current.some((c) => c.slug === s.slug)),
          ]),
        )
        .catch((e) => setError(errorMessage(e)));
  }, [portfolio.is_demo]);
  async function create() {
    setFeedback('');
    setBusy(true);
    setError('');
    try {
      const created = await api<Share>('/shares', {
        method: 'POST',
        body: { title, include_performance: showReturn },
        token: portfolio.is_demo ? null : undefined,
      });
      setShare(created);
      if (!created.is_demo) setPrevious((p) => [created, ...p]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      setError('');
      await navigator.clipboard.writeText(`${window.location.origin}/share/${share!.slug}`);
      setFeedback('Postcard link copied.');
      trackEvent('share_copy', share!.slug);
    } catch {
      setError('Copy the link below to share your postcard.');
    }
  }
  async function revoke(slug = share!.slug) {
    setBusy(true);
    setError('');
    try {
      await api(`/shares/${slug}`, { method: 'DELETE' });
      if (share?.slug === slug) setShare(null);
      setPrevious((p) => p.filter((s) => s.slug !== slug));
      setFeedback('The public postcard link has been removed.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Share portfolio" onClose={onClose} wide>
      <div className="share-modal-content">
        <p className="form-intro">
          {share
            ? 'This snapshot is public. Anyone with the link can view it.'
            : 'Preview the postcard. Balances, quantities and buy prices stay private.'}
        </p>
        {portfolio.allocation.length > 0 ? (
          <Postcard
            title={share?.title || title}
            allocation={share?.allocation || portfolio.allocation}
            performance={
              share ? share.profit_loss_pct : showReturn ? portfolio.profit_loss_pct : null
            }
            isDemo={share ? share.is_demo : portfolio.is_demo}
            source={share?.data_source || portfolio.market.source}
            asOf={share?.as_of || portfolio.market.as_of}
          />
        ) : (
          <p className="method-note">Add a holding to create a new postcard.</p>
        )}
        {!!portfolio.allocation.length &&
          (!share ? (
            <>
              <label className="share-title-field">
                Give your postcard a title
                <input
                  maxLength={60}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  disabled={portfolio.profit_loss_pct === null}
                  checked={showReturn}
                  onChange={(e) => setShowReturn(e.target.checked)}
                />
                Include unrealized return percentage{' '}
                {portfolio.profit_loss_pct === null && ' (needs buy prices)'}
              </label>
              <div className="share-privacy">
                <ShieldCheck size={17} />
                <span>
                  Anyone with the link sees your title and allocation. Keep personal details out of
                  the title.
                  {portfolio.is_demo
                    ? ' This sample postcard is public and cannot be revoked.'
                    : ' You can remove your public links here anytime.'}
                </span>
              </div>
              <button
                className="button primary full-width"
                disabled={busy || !title.trim() || !portfolio.allocation.length}
                onClick={create}
              >
                {busy ? <LoaderCircle size={17} className="spinning" /> : <Share2 size={17} />}
                Create public postcard
              </button>
            </>
          ) : (
            <>
              <div className="share-success">
                <Check size={17} />
                Your public link is ready.
              </div>
              <input
                className="share-url"
                aria-label="Public postcard URL"
                readOnly
                value={`${window.location.origin}/share/${share.slug}`}
                onFocus={(e) => e.target.select()}
              />
              <div className="share-actions">
                <button className="button primary" onClick={copy}>
                  <Copy size={16} />
                  Copy link
                </button>
                <button
                  className="button secondary"
                  onClick={async () => {
                    try {
                      await downloadPostcard(share);
                      setFeedback('Postcard downloaded.');
                      trackEvent('share_download', share.slug);
                    } catch (e) {
                      setError(errorMessage(e));
                    }
                  }}
                >
                  <Download size={16} />
                  Save image
                </button>
                <a
                  className="button secondary icon-button"
                  href={`/share/${share.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open public postcard"
                >
                  <ExternalLink size={16} />
                </a>
              </div>
              {!share.is_demo && (
                <button
                  className="danger-link revoke-link"
                  disabled={busy}
                  onClick={() => revoke()}
                >
                  Remove this public link
                </button>
              )}
            </>
          ))}
        {feedback && (
          <div className="share-success" role="status">
            <Check size={16} />
            {feedback}
          </div>
        )}
        {previous.length > 0 && !share && (
          <section className="previous-shares">
            <h3>Your published postcards</h3>
            <p>Removing a link makes the postcard and its image unavailable.</p>
            {previous.map((s) => (
              <div key={s.slug}>
                <a href={`/share/${s.slug}`} target="_blank" rel="noreferrer">
                  {s.title}
                  <ExternalLink size={12} />
                </a>
                <button
                  className="icon-button"
                  aria-label={`Remove postcard ${s.title}`}
                  disabled={busy}
                  onClick={() => revoke(s.slug)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </section>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

export function CopilotPanel({
  initialQuestion,
  onClose,
  portfolio,
}: {
  initialQuestion: string;
  onClose: () => void;
  portfolio: Portfolio;
}) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<
    { question: string; reply?: ChatReply; error?: string }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const initialized = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  async function send(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true);
    setQuestion('');
    setMessages((m) => [...m, { question: text }]);
    try {
      const reply = await api<ChatReply>('/chat', {
        method: 'POST',
        body: { message: text },
        token: portfolio.is_demo ? null : undefined,
      });
      setMessages((m) => [...m.slice(0, -1), { question: text, reply }]);
    } catch (e) {
      setMessages((m) => [...m.slice(0, -1), { question: text, error: errorMessage(e) }]);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (initialQuestion && !initialized.current) {
      initialized.current = true;
      void send(initialQuestion);
    }
  }, []);
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages, busy]);
  return (
    <Modal title="Ask Patro" onClose={onClose} wide>
      <div className="copilot-content">
        <div className="copilot-context">
          <Sparkles size={16} />
          <span>
            Grounded in {portfolio.is_demo ? 'the sample' : 'your'} portfolio ·{' '}
            {sourceLabel(portfolio.market.source)}
          </span>
        </div>
        <div className="chat-scroll" aria-live="polite">
          {!messages.length && (
            <div className="copilot-welcome">
              <div className="copilot-symbol">
                <Sparkles size={26} />
              </div>
              <h3>What would you like to know?</h3>
              <p>
                Ask about your mix, your cost basis, or what’s driving your portfolio. Patro works
                with the numbers you see here.
              </p>
              <div className="suggested-questions">
                {[
                  'How concentrated is my portfolio?',
                  'Explain my profit and loss.',
                  'What is driving my daily move?',
                ].map((q) => (
                  <button key={q} onClick={() => send(q)}>
                    {q}
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div className="chat-exchange" key={i}>
              <div className="chat-question">{m.question}</div>
              {m.reply ? (
                <div className="chat-reply">
                  <div className="chat-mode">
                    <Sparkles size={14} />
                    {m.reply.mode === 'ai' ? 'PATRO AI' : 'LOCAL PORTFOLIO SUMMARY'}
                  </div>
                  <p>{m.reply.message}</p>
                  {m.reply.highlights.length > 0 && (
                    <div className="chat-highlights">
                      {m.reply.highlights.map((h) => (
                        <div key={h.label}>
                          <span>{h.label}</span>
                          <strong>{h.value}</strong>
                          <small>{h.detail}</small>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="chat-disclaimer">{m.reply.disclaimer}</p>
                </div>
              ) : m.error ? (
                <p className="form-error" role="alert">
                  {m.error}
                </p>
              ) : (
                <div className="chat-thinking">
                  <LoaderCircle size={16} className="spinning" />
                  Checking your portfolio…
                </div>
              )}
            </div>
          ))}
          <div ref={end} />
        </div>
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            void send(question);
          }}
        >
          <input
            aria-label="Ask Patro a question"
            placeholder="What would you like to understand?"
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={busy}
          />
          <button
            className="icon-button"
            aria-label="Send question"
            disabled={busy || !question.trim()}
          >
            <Send size={18} />
          </button>
        </form>
        <p className="form-footnote">
          Each question uses a fresh portfolio snapshot. When AI is offline, Patro uses local
          calculations. For information only.
        </p>
      </div>
    </Modal>
  );
}
