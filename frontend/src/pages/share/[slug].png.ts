import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { createPostcardPngHandler } from '../../lib/postcard-png';
import { getPublicShare, postcardSvg } from '../../lib/shares';
import artwork from '../../assets/horizon.webp?inline';
// Share the encoded backdrop between renders. Only the server imports the image bytes.
let backdrop: Promise<string> | undefined;
function loadBackdrop() {
  return (backdrop ??= sharp(Buffer.from(artwork.split(',')[1], 'base64'))
    .resize(1200)
    .jpeg({ quality: 87 })
    .toBuffer()
    .then((image) => 'data:image/jpeg;base64,' + image.toString('base64')));
}

const postcardPng = createPostcardPngHandler({
  getShare: getPublicShare,
  render: async (share) =>
    sharp(Buffer.from(postcardSvg(share, await loadBackdrop())))
      .png()
      .toBuffer(),
});

export const GET: APIRoute = ({ params }) => postcardPng(params.slug || '');
