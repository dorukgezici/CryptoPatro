import { useId } from 'react';
const colors: Record<string, string> = {
  BTC: '#f7931a',
  ETH: '#627eea',
  SOL: '#050609',
  USDC: '#2775ca',
  AVAX: '#e84142',
  LINK: '#315ddd',
};
export default function CoinIcon({
  symbol,
  size = 'normal',
}: {
  symbol: string;
  size?: 'normal' | 'small';
}) {
  const id = useId();
  return (
    <svg
      className={'coin ' + size}
      viewBox="0 0 32 32"
      width={size === 'small' ? 24 : 36}
      height={size === 'small' ? 24 : 36}
      fill="white"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="16" fill={colors[symbol]} />
      {symbol === 'BTC' && (
        <g transform="rotate(14 16 16)" fill="none" stroke="white">
          <path strokeWidth="1.7" d="M13.7 5v4m4-4v4m-4 14v4m4-4v4" />
          <path
            strokeWidth="2.6"
            d="M9 9.5h8.5c6.1 0 6 6.1 0 6.1H13m4.5 0c7.1 0 7.1 6.9 0 6.9H9m4-13v13"
          />
        </g>
      )}
      {symbol === 'ETH' && (
        <>
          <path d="m16 3 7 13-7 4-7-4zm0 18.6 7-4L16 28l-7-10.4z" />
          <path fill="#abbcf6" d="m16 3 7 13-7 4zm0 18.6 7-4L16 28z" />
          <path fill="#4561c4" opacity=".5" d="m9 16 7-3 7 3-7 4z" />
        </>
      )}
      {symbol === 'SOL' && (
        <>
          <defs>
            <linearGradient id={id} x2="0.35" y2="1">
              <stop stopColor="#15f7a7" />
              <stop offset="1" stopColor="#ac58ff" />
            </linearGradient>
          </defs>
          <path
            fill={'url(#' + id + ')'}
            d="M9.5 8H26l-3.5 4H6zm-3.5 6h16.5l3.5 4H9.5zm3.5 6H26l-3.5 4H6z"
          />
        </>
      )}
      {symbol === 'USDC' && (
        <g stroke="white" fill="none" strokeWidth="1.8">
          <path d="M12 6a10.7 10.7 0 0 0 0 20M20 6a10.7 10.7 0 0 1 0 20M16 8v3m0 10v3m3.3-10c-.6-4.3-7.9-3.6-6.3.2 1.1 2.7 6.5.8 6.5 4.1s-6.6 3.8-7 .1" />
        </g>
      )}
      {symbol === 'AVAX' && (
        <path d="M14.8 7q1.2-2 2.4 0l2 3.6q.7 1.2 0 2.4L14 22q-.6 1-2 1H7q-1.6 0-.8-1.5zm5.4 9.3q.7-1.2 1.5 0l3.1 5.3q.8 1.4-.9 1.4h-6q-1.6 0-.8-1.4z" />
      )}
      {symbol === 'LINK' && (
        <path d="m16 6 9 5v10l-9 5-9-5V11z" fill="none" strokeWidth="3.3" stroke="white" />
      )}
    </svg>
  );
}
