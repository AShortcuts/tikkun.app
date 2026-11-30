<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import SoferMark from './SoferMark.svelte'
  import { afterAnimations } from './after-animations.ts'

  // Option 3: the cover is a parchment sheet. Its lower edge lifts and curls, then
  // rolls up the screen, thickening as it gathers the sheet, aleph and all.
  // With `written`, the aleph is first written stroke by stroke (option 8).
  let { open, progress, step, oncomplete, written = false }: {
    open: boolean
    progress: number
    step: number
    oncomplete: () => void
    written?: boolean
  } = $props()
  let cover: HTMLElement | undefined = $state()
  let filled = $state(false)
  const parting = $derived(open && filled)

  $effect(() => {
    if (parting && cover) return afterAnimations(cover, oncomplete)
  })
</script>

<section class="demo-cover scroll" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <div class="sheet" aria-hidden="true">
    <div class="demo-aleph">
      {#if written}
        <SoferMark {progress} onfilled={() => { filled = true }} />
      {:else}
        <ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} />
      {/if}
    </div>
    <p class="demo-caption">Opening your reading…</p>
    <div class="curl"></div>
  </div>
  <div class="roll" aria-hidden="true"><div class="turns"></div></div>
</section>

<style>
  /* --roll-progress (registered in demo-cover.css) runs 0 to 1 and drives every
     piece, so the roll, the sheet's edge and the curl never drift apart. */
  .scroll {
    --roll: calc(12px + 36px * var(--roll-progress));
    --travel: calc(var(--roll-progress) * (100dvh + 52px));
    --roll-center: calc(100dvh - var(--travel));
  }

  .sheet {
    position: absolute;
    inset: 0;
    background: var(--paper-color);
    clip-path: inset(0 0 var(--travel) 0);
  }

  /* Just above the roll the parchment bends away from the light. */
  .curl {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(var(--roll-center) - var(--roll) * 2.2);
    height: calc(var(--roll) * 2.2);
    background: linear-gradient(
      to bottom,
      transparent,
      color-mix(in srgb, var(--paper-color), black 5%) 70%,
      color-mix(in srgb, var(--paper-color), black 12%)
    );
    opacity: calc(var(--roll-progress) * 14);
  }

  /* A cylinder of rolled parchment: shaded underside, a lit crown, and a shadow on the reading. */
  .roll {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: var(--roll);
    transform: translateY(calc(var(--roll-center) - var(--roll) / 2));
    border-radius: calc(var(--roll) / 2) / 50%;
    background: linear-gradient(
      to bottom,
      color-mix(in srgb, var(--paper-color), black 18%),
      color-mix(in srgb, var(--paper-color), white 45%) 30%,
      var(--paper-color) 50%,
      color-mix(in srgb, var(--paper-color), black 14%) 76%,
      color-mix(in srgb, var(--paper-color), black 30%)
    );
    box-shadow:
      0 calc(4px + 14px * var(--roll-progress)) calc(10px + 22px * var(--roll-progress)) rgb(0 0 0 / 0.2),
      0 1px 2px rgb(0 0 0 / 0.18);
    opacity: calc(var(--roll-progress) * 30);
  }

  /* Faint layers of parchment slide round the roll as it turns. */
  .turns {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: repeating-linear-gradient(to bottom, transparent 0 5px, rgb(0 0 0 / 0.06) 5px 6px);
    background-position: 0 calc(var(--roll-progress) * -1400px);
    mask-image: linear-gradient(transparent, black 35%, black 65%, transparent);
  }

  /* The edge lifts and curls first, then the roll gathers speed up the page. */
  .scroll.parting { animation: roll-up 1500ms 300ms both; }

  @keyframes roll-up {
    0% { --roll-progress: 0; animation-timing-function: cubic-bezier(0.3, 0, 0.6, 1); }
    16% { --roll-progress: 0.035; animation-timing-function: cubic-bezier(0.45, 0, 0.25, 1); }
    100% { --roll-progress: 1; }
  }
</style>

