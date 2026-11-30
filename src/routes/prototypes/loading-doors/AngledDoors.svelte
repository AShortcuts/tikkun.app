<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { afterAnimations } from './after-animations.ts'

  // Option 10: the diagonal doors, with the seam turning flat toward each side so
  // the panels have angled ends. The aleph stays whole and steps back as they part.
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

<section class="demo-cover angled" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <div class="panel upper" aria-hidden="true"></div>
  <div class="panel lower" aria-hidden="true"></div>
  <div class="demo-seal" aria-hidden="true">
    <div class="demo-aleph"><ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} /></div>
    <p class="demo-caption">Opening your reading…</p>
  </div>
</section>

<style>
  /* The seam is flat at the sides and runs at 45 degrees through the middle, 2 x --bend wide. */
  .angled {
    --bend: min(26vw, 22vh);
    --travel: calc(max(50vw, 50dvh) + var(--bend) + 4px);
  }

  .panel {
    position: absolute;
    inset: 0;
    background: var(--paper-color);
  }

  .upper {
    clip-path: polygon(
      0 0, 100% 0,
      100% calc(50% + var(--bend)),
      calc(50% + var(--bend)) calc(50% + var(--bend)),
      calc(50% - var(--bend)) calc(50% - var(--bend)),
      0 calc(50% - var(--bend))
    );
  }

  /* Painted last and reaching 2px past the seam, so the closed panels show no line. */
  .lower {
    clip-path: polygon(
      0 calc(50% - var(--bend) - 2px),
      calc(50% - var(--bend) + 1px) calc(50% - var(--bend) - 2px),
      calc(50% + var(--bend) + 1px) calc(50% + var(--bend) - 2px),
      100% calc(50% + var(--bend) - 2px),
      100% 100%, 0 100%
    );
  }

  .parting .demo-seal { animation: demo-seal-recede 420ms cubic-bezier(0.23, 1, 0.32, 1) 300ms both; }
  .parting .upper { animation: part-upper 760ms cubic-bezier(0.76, 0, 0.24, 1) 420ms both; }
  .parting .lower { animation: part-lower 760ms cubic-bezier(0.76, 0, 0.24, 1) 420ms both; }

  @keyframes part-upper { to { transform: translate(calc(var(--travel) * 0.5), calc(var(--travel) * -1)); } }
  @keyframes part-lower { to { transform: translate(calc(var(--travel) * -0.5), var(--travel)); } }
</style>

