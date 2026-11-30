<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { READER_ALEPH_PATH } from '$lib/components/reader-loading.ts'
  import { afterAnimations } from './after-animations.ts'

  // Option 4: gold leaf is laid across the finished aleph from right to left,
  // a welcome appears beneath it, then the whole cover fades away together.
  let { open, progress, step, oncomplete }: {
    open: boolean
    progress: number
    step: number
    oncomplete: () => void
  } = $props()
  let cover: HTMLElement | undefined = $state()
  let filled = $state(false)
  const parting = $derived(open && filled)
  const alephSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="${READER_ALEPH_PATH}"/></svg>`
  const alephMask = `url("data:image/svg+xml,${encodeURIComponent(alephSvg)}")`

  $effect(() => {
    if (parting && cover) return afterAnimations(cover, oncomplete)
  })
</script>

<section class="demo-cover gilded" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <div class="demo-aleph" aria-hidden="true">
    <ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} />
    <div class="leaf" style:mask-image={alephMask} style:-webkit-mask-image={alephMask}></div>
    <div class="glint" style:mask-image={alephMask} style:-webkit-mask-image={alephMask}></div>
  </div>
  <p class="demo-caption loading-caption" aria-hidden="true">Opening your reading…</p>
  <p class="demo-caption welcome" aria-hidden="true">Welcome</p>
</section>

<style>
  .gilded {
    --gilt-deep: oklch(52% 0.1 70);
    --gilt: oklch(68% 0.12 80);
    --gilt-light: oklch(88% 0.09 92);
    background: var(--paper-color);
  }

  :global(html[data-reader-theme='sepia']) .gilded {
    --gilt-deep: oklch(46% 0.1 66);
    --gilt: oklch(60% 0.12 74);
    --gilt-light: oklch(82% 0.1 88);
  }

  /* On dark paper gold reads as light, so it is softer and warmer. */
  :global(html[data-reader-theme='dark']) .gilded {
    --gilt-deep: oklch(60% 0.09 72);
    --gilt: oklch(76% 0.1 80);
    --gilt-light: oklch(93% 0.05 92);
  }

  .leaf, .glint {
    position: absolute;
    inset: 0;
    mask-size: 100% 100%;
    -webkit-mask-size: 100% 100%;
  }

  /* Leaf is lit from the upper right, like a gilded letter on a mantle. */
  .leaf {
    background: linear-gradient(200deg, var(--gilt-light) 0%, var(--gilt) 38%, var(--gilt-deep) 70%, var(--gilt) 100%);
    clip-path: inset(0 0 0 100%);
  }

  .glint {
    background: linear-gradient(90deg, transparent 40%, var(--gilt-light) 50%, transparent 60%);
    background-size: 300% 100%;
    opacity: 0;
  }

  .welcome {
    color: var(--gilt);
    font-variant: small-caps;
    letter-spacing: 0.18em;
    opacity: 0;
  }

  .parting .leaf { animation: lay-leaf 900ms cubic-bezier(0.45, 0, 0.2, 1) 150ms both; }
  .parting .glint { animation: glint 900ms cubic-bezier(0.45, 0, 0.2, 1) 150ms both; }
  .parting .loading-caption { animation: fade-out 300ms ease-out 150ms both; }
  .parting .welcome { animation: fade-in 600ms ease-out 750ms both; }
  .gilded.parting { animation: fade-out 700ms cubic-bezier(0.4, 0, 0.2, 1) 2100ms both; }

  @keyframes lay-leaf { to { clip-path: inset(0 0 0 0); } }

  @keyframes glint {
    from { opacity: 1; background-position: 0% 0; }
    85% { opacity: 1; }
    to { opacity: 0; background-position: 100% 0; }
  }

  @keyframes fade-in { to { opacity: 1; } }
  @keyframes fade-out { to { opacity: 0; } }
</style>

