<script lang="ts">
  import { resolve } from '$app/paths'
  import InformationPage from '$lib/components/InformationPage.svelte'
  import { supportEmail } from '$lib/support-contact'
  import AnalyticsPreference from '../../../../app/analytics/AnalyticsPreference.svelte'
</script>

<svelte:head>
  <title>Privacy Policy — Tikkun Reader</title>
  <meta name="description" content="How Tikkun Reader handles local reading data, downloads, optional permissions, and support requests." />
</svelte:head>

<InformationPage title="Privacy policy" current="privacy" introduction="Your practice is personal. Here is what stays on your device, and what happens when you connect.">
  <p class="information-date">Last updated <time datetime="2026-11-29">November 29, 2026</time></p>
  <section aria-labelledby="privacy-overview">
    <h2 id="privacy-overview">A reader without an account</h2>
    <p>Tikkun Reader lets you read and practice without signing up. This policy covers the Tikkun Reader website and app.</p>
    <p>We do not use advertising trackers or sell your personal information. Reading preferences and saved places are kept on your device, not in a Tikkun user account.</p>
  </section>
  <section aria-labelledby="privacy-local">
    <h2 id="privacy-local">What stays on your device</h2>
    <p>The reader uses browser or app storage for settings, bookmarks, recent reading positions, and downloaded audio. This lets you return to your place and use downloaded content offline.</p>
    <p>The reader also keeps a practice history on your device: which aliyot you listened to or read, on which days, and for how long, along with when new recordings arrived. It keeps about 400 days of history and is never sent to us or anyone else.</p>
    <p>You can remove downloaded recordings through the reader's storage controls. Clearing the website's data in your browser, or deleting the app and its data, removes local settings and saved content. Device backups are governed by your device and backup-provider settings.</p>
  </section>
  <section aria-labelledby="privacy-network">
    <h2 id="privacy-network">When you connect</h2>
    <p>The website and app request pages, Torah text, recordings, and updates needed to work. Our hosting and delivery provider, Cloudflare, may process technical request information such as your IP address, browser details, requested files, and request times to deliver and protect the service.</p>
    <p>Local storage does not mean that network requests are anonymous. See <a href="https://www.cloudflare.com/privacypolicy/" rel="noreferrer">Cloudflare's privacy policy</a> for its handling of this information. External sites and services you choose to open have their own privacy policies.</p>
  </section>
  <section aria-labelledby="privacy-analytics">
    <h2 id="privacy-analytics">Privacy-preserving analytics</h2>
    <p>When analytics are on, our self-hosted Melytics service receives page categories, feature actions, playback and visible-page time, error categories, your device's local hour and day of the week, and how far ahead an opened reading is scheduled (for example, this week or next month). Website and app statistics are kept separate. We do not send search text, exact passages, bookmarks, recordings, full referrer URLs, or error messages in analytics.</p>
    <p>The app and the website also send one check-in per day with the device type, major system version, app version, whether this is the first check-in of the week or month, and whether the device has checked in before. This lets us count daily, weekly, and monthly active devices and how many return. Only the date of the last check-in is stored on your device or browser.</p>
    <p>The service processes your IP address and browser or app information to estimate daily visitors and report device, country, and approximate state or province. The state or province is looked up on our own server using <a href="https://db-ip.com" rel="noreferrer">IP geolocation by DB-IP</a>. It uses a daily salted hash instead of storing the raw IP address in analytics, and it never stores your IP address or city. We do not create a persistent analytics identifier or use analytics cookies. Raw analytics records are retained for 90 days; daily summaries are kept longer.</p>
    <p>You can turn collection off on this device here or in Reader Settings under More. Offline activity is not queued for later delivery.</p>
    <AnalyticsPreference />
  </section>
  <section aria-labelledby="privacy-permissions">
    <h2 id="privacy-permissions">Permissions and sharing</h2>
    <p>The reader does not need microphone access to read or listen.</p>
    <p>Copying, printing, or sharing content happens only when you use those controls.</p>
  </section>
  <section aria-labelledby="privacy-support">
    <h2 id="privacy-support">Support and diagnostics</h2>
    <p>If you email us, we receive your email address and whatever message or attachments you choose to send. We use that information to respond and investigate your request. Please send only what is needed to explain the issue.</p>
    <p>The reader can create a local diagnostic report containing its build, coarse browser details, and recent error categories. Reports are not sent automatically. You decide whether to copy, download, or email one.</p>
    <p>For privacy questions or a request to delete support correspondence, email <a href={`mailto:${supportEmail}`}>{supportEmail}</a>. We cannot access or delete reading data stored only on your device.</p>
  </section>
  <section aria-labelledby="privacy-changes">
    <h2 id="privacy-changes">Changes to this policy</h2>
    <p>We will update this page and its date when our practices change. If anything is unclear, <a href={resolve('/support')}>get in touch</a>.</p>
  </section>
</InformationPage>
