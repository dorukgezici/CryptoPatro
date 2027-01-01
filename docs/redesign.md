# CryptoPatro interface

[Desktop landing](screenshots/redesign-landing.jpg) · [Mobile landing](screenshots/redesign-mobile-home.jpg) · [Mobile dashboard](screenshots/redesign-mobile-dashboard.jpg) · [Postcard](screenshots/redesign-postcard.png)

![Dashboard with sample holdings](screenshots/redesign-dashboard.jpg)

## Trying the redesign

Follow the [local setup](../README.md#run-locally). On the home page, choose **Start tracking** to enter a quantity or **View demo** to explore a sample portfolio. Returning visitors can open **My portfolio**. The demo stays separate from personal holdings.

The overview shows the price source, portfolio value, unrealized gain or loss, and allocation. Use **24H** or **7D** to see how today's quantities would have been valued at earlier prices. The eye button hides amounts and remembers that choice on this browser.

The same four tabs appear at the top on desktop and at the bottom on phones. Choose **Markets** to search or set a price alert for a particular coin. **Share portfolio** previews the public postcard before publication. The screenshots use sample holdings and reflect prices at capture time.

## Artwork

The built-in image generator produced the landscape. The optimized [WebP](../frontend/src/assets/horizon.webp) supplies the home page hero and the artwork for social previews and postcards. The site renders the headline and controls separately.

<details>
<summary>Generation prompt</summary>

Use case: stylized-concept. A very wide cinematic panoramic 2.45:1 landscape, full-bleed premium art direction for the background of an elegant dark fintech website. A breathtaking minimalist black and burnt orange sci-fi landscape in the style of a fine-art monochrome photograph, with tactile fine film grain. The defining focal point: a single perfectly circular ENORMOUS bright blazing orange sun, a crisp solid disk glowing tangerine (#FF7229) with delicate mottled ink grain, NOT a ring, centered at exactly 74% across the image from the left, centered 48% from the top, diameter about 51% of the image HEIGHT. The sun sets behind multiple layers of highly detailed jagged black alpine mountain silhouettes and swirling orange-lit mist on the right, with a tiny solitary human explorer standing on the sharp point of a dark rocky cliff, silhouetted in front of the bottom of the sun for a sense of scale. Epic, majestic, deep blacks. Backlit rugged mountains with delicate ember ridgelines extending all the way across the bottom fifth of the frame. The upper sky is almost black with a few very sparse tiny warm white dust stars. Crucial asymmetric composition: left 48% of frame must be very dark pure charcoal black open negative sky for future typography, no bright areas on left. The glow and orange mist concentrate around the sun on the right. Foreground fades to pitch black along bottom. This should feel like a luxurious screen printed movie poster, gorgeous detailed analog texture, restrained warm palette of obsidian, vermilion and orange, rich dramatic chiaroscuro. No text, no typography, no UI elements, no icons, no logos or coins, no frames, no borders, no geometric overlays, no lens flare, no extra planets, no blue or purple. Extra wide horizontal panoramic composition.

</details>
