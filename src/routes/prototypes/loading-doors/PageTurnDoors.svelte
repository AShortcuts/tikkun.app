<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { afterAnimations } from './after-animations.ts'

  // Option 9: the cover is the page of a sefer. Bound on the right, as Hebrew books
  // are, it turns from its left edge, carrying the aleph over to the reading.
  let { open, progress, step, oncomplete }: {
    open: boolean
    progress: number
    step: number
    oncomplete: () => void
  } = $props()
  let cover: HTMLElement | undefined = $state()
  let filled = $state(false)
  const parting = $derived(open && filled)

  $effect(() => {
    if (parting && cover) return afterAnimations(cover, oncomplete)
  })
</script>

<section class="demo-cover page-turn" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <div class="cast-shadow" aria-hidden="true"></div>
  <div class="book" aria-hidden="true">
    <div class="page">
      <div class="front">
        <div class="demo-aleph"><ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} /></div>
        <p class="demo-caption">Opening your reading…</p>
      </div>
      <div class="back"></div>
    </div>
  </div>
</section>

<style>
  .page-turn { --turn: cubic-bezier(0.5, 0, 0.2, 1); }

  .book {
    position: absolute;
    inset: 0;
    perspective: 1500px;
  }

  .page {
    position: absolute;
    inset: 0;
    transform-origin: right center;
    transform-style: preserve-3d;
  }

  .front, .back {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
  }

  .front { background: var(--paper-color); }

  /* The turning page darkens toward the spine as it lifts. */
  .front::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(to left, rgb(0 0 0 / 0.22), transparent 55%);
    opacity: 0;
  }

  .back {
    transform: rotateY(180deg);
    background: linear-gradient(to right, color-mix(in srgb, var(--paper-color), black 16%), color-mix(in srgb, var(--paper-color), black 6%) 40%);
  }

  /* The page's shadow sweeps over the reading as it turns. */
  .cast-shadow {
    position: absolute;
    inset: 0;
    background: linear-gradient(to left, rgb(0 0 0 / 0.18), transparent 70%);
    opacity: 0;
  }

  .parting .demo-caption { animation: fade-out 250ms ease-out 200ms both; }
  .parting .page { animation: turn 1150ms var(--turn) 350ms both; }
  .parting .front::after { animation: lift-shade 1150ms var(--turn) 350ms both; }
  .parting .cast-shadow { animation: sweep-shadow 1150ms var(--turn) 350ms both; }

  @keyframes turn { to { transform: rotateY(178deg); } }

  @keyframes lift-shade { 50% { opacity: 1; } to { opacity: 1; } }

  @keyframes sweep-shadow {
    30% { opacity: 1; }
    to { opacity: 0; }
  }

  @keyframes fade-out { to { opacity: 0; } }
</style>

