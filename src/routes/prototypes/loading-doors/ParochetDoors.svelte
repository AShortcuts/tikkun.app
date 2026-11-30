<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { afterAnimations } from './after-animations.ts'

  // Option 7: the paper softens into a parochet. Folds appear, the aleph steps
  // back, and the two halves are drawn aside to the tiebacks, gathering as they go.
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

<section class="demo-cover parochet" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <div class="curtain left" aria-hidden="true"><div class="folds"></div></div>
  <div class="curtain right" aria-hidden="true"><div class="folds"></div></div>
  <div class="demo-seal" aria-hidden="true">
    <div class="demo-aleph"><ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} /></div>
    <p class="demo-caption">Opening your reading…</p>
  </div>
</section>

<style>
  .parochet { --draw: cubic-bezier(0.55, 0, 0.25, 1); }

  /* The right half is painted last and overlaps by 2px, so the closed curtain has no seam. */
  .curtain {
    position: absolute;
    top: 0;
    bottom: 0;
    width: calc(50% + 1px);
    background: var(--paper-color);
  }

  .left { left: 0; transform-origin: left top; }
  .right { right: 0; transform-origin: right top; }

  /* Soft vertical folds; drawing the curtain aside squeezes them into deep gathers. */
  .folds {
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(
      90deg,
      rgb(0 0 0 / 0) 0,
      rgb(0 0 0 / 0.07) 18px,
      rgb(255 255 255 / 0.08) 34px,
      rgb(0 0 0 / 0) 48px
    );
    opacity: 0;
  }

  .parting .folds { animation: show-folds 500ms ease-out 150ms both; }
  .parting .demo-seal { animation: demo-seal-recede 420ms cubic-bezier(0.23, 1, 0.32, 1) 300ms both; }
  .parting .left { animation: draw-left 1150ms var(--draw) 550ms both; }
  .parting .right { animation: draw-right 1150ms var(--draw) 550ms both; }

  @keyframes show-folds { to { opacity: 1; } }

  /* Each half gathers toward its side while the hem lifts toward the tieback. */
  @keyframes draw-left {
    70% {
      transform: scaleX(0.16);
      clip-path: polygon(0 0, 100% 0, 100% 48%, 0 78%);
      opacity: 1;
    }
    to {
      transform: translateX(-20%) scaleX(0.12);
      clip-path: polygon(0 0, 100% 0, 100% 44%, 0 74%);
      opacity: 0;
    }
  }

  @keyframes draw-right {
    70% {
      transform: scaleX(0.16);
      clip-path: polygon(0 0, 100% 0, 100% 78%, 0 48%);
      opacity: 1;
    }
    to {
      transform: translateX(20%) scaleX(0.12);
      clip-path: polygon(0 0, 100% 0, 100% 74%, 0 44%);
      opacity: 0;
    }
  }
</style>

