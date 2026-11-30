<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { afterAnimations } from './after-animations.ts'

  // Option 6: a window shaped like the luchot opens from behind the aleph,
  // traced by a fine line, and grows until the reading fills the screen.
  let { open, progress, step, oncomplete }: {
    open: boolean
    progress: number
    step: number
    oncomplete: () => void
  } = $props()
  let cover: HTMLElement | undefined = $state()
  let filled = $state(false)
  const parting = $derived(open && filled)
  const maskId = $props.id()
  // Two tablets with rounded tops, 200 by 260 units, centered on the origin.
  const luchot = 'M -100 130 V -80 A 50 50 0 0 1 0 -80 A 50 50 0 0 1 100 -80 V 130 Z'

  $effect(() => {
    if (parting && cover) return afterAnimations(cover, oncomplete)
  })
</script>

<section class="demo-cover" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <svg class="veil" aria-hidden="true">
    <mask id="{maskId}-window">
      <rect width="100%" height="100%" fill="white" />
      <svg x="50%" y="50%" overflow="visible"><path class="window" d={luchot} fill="black" /></svg>
    </mask>
    <rect class="paper" width="100%" height="100%" mask="url(#{maskId}-window)" />
    <svg x="50%" y="50%" overflow="visible"><path class="window outline" d={luchot} /></svg>
  </svg>
  <div class="demo-seal" aria-hidden="true">
    <div class="demo-aleph"><ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} /></div>
    <p class="demo-caption">Opening your reading…</p>
  </div>
</section>

<style>
  .veil {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .paper { fill: var(--paper-color); }

  .window {
    transform: scale(0);
    transform-origin: 0 0;
  }

  .outline {
    fill: none;
    stroke: var(--light-text-color);
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
  }

  /* The aleph steps back first, so the luchot open on clear paper. */
  .parting .demo-seal { animation: demo-seal-recede 420ms cubic-bezier(0.23, 1, 0.32, 1) 300ms both; }
  .parting .window { animation: open-window 1250ms cubic-bezier(0.7, 0, 0.2, 1) 560ms both; }
  .parting .outline {
    animation:
      open-window 1250ms cubic-bezier(0.7, 0, 0.2, 1) 560ms both,
      fade-out 400ms ease-out 1300ms both;
  }

  @keyframes open-window {
    from { transform: scale(0); }
    to { transform: scale(14); }
  }

  @keyframes fade-out { to { opacity: 0; } }
</style>

