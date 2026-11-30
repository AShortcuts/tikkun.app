<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { createLoadingFill } from '$lib/components/reader-loading-fill.ts'

  // Option 2: the aleph still splits with the doors, but the seam is invisible
  // until a fine crease is drawn out from the letter just before the doors part.
  // A whole copy covers the halves while they rest; the browser clips paper and
  // ink separately, so the halves alone always leave a faint line in the letter.
  let { open, progress, step, oncomplete }: {
    open: boolean
    progress: number
    step: number
    oncomplete: () => void
  } = $props()
  let upperDoor: HTMLDivElement | undefined = $state()
  let filled = $state(false)
  const parting = $derived(open && filled)
  const fill = createLoadingFill()

  $effect(() => {
    if (!parting || !upperDoor) return
    const animations = upperDoor.getAnimations()
    const complete = oncomplete
    let active = true
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (active) complete()
    })
    return () => { active = false }
  })
</script>

<section class="reader-loading-doors" class:open class:parting role="status" aria-live="polite" aria-hidden={open}>
  <span class="loading-status">Opening your reading…</span>
  <div class="reader-door northeast" bind:this={upperDoor} aria-hidden="true">
    <div class="door-paper">
      <div class="aleph"><ReaderLoadingMark {progress} {step} {fill} /></div>
    </div>
  </div>
  <div class="reader-door southwest" aria-hidden="true">
    <div class="door-paper">
      <div class="aleph"><ReaderLoadingMark {progress} {step} {fill} /></div>
      <p class="caption">Opening your reading…</p>
    </div>
  </div>
  <div class="aleph whole" aria-hidden="true">
    <ReaderLoadingMark {progress} {step} {fill} onfilled={() => { filled = true }} />
  </div>
  <div class="crease" aria-hidden="true"></div>
</section>

<style>
  .reader-loading-doors {
    --door-size: max(100vw, 100dvh);
    --door-travel: calc(25vw + 25dvh + 2px);
    --mark-size: clamp(144px, 32vmin, 228px);
    position: fixed;
    z-index: 400;
    inset: 0;
    overflow: hidden;
    color: var(--text-color);
  }

  .loading-status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .reader-door { position: absolute; inset: 0; overflow: hidden; }

  .door-paper {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--door-size);
    height: var(--door-size);
    transform: translate(-50%, -50%);
    background: var(--paper-color);
  }

  .northeast .door-paper { clip-path: polygon(0 0, 100% 0, 100% 100%); }

  /* The lower door is painted last and reaches 2px past the diagonal, so its
     anti-aliased edge always lies over the solid upper door: no hairline. */
  .southwest .door-paper {
    clip-path: polygon(0 0, 2px 0, 100% calc(100% - 2px), 100% 100%, 0 100%);
  }

  .aleph {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--mark-size);
    height: var(--mark-size);
    transform: translate(-50%, -50%);
  }

  .aleph :global(.reader-loading-mark) { width: 100%; height: 100%; }

  /* Only one copy shows at a time: the whole aleph at rest, then the two
     halves from the frame the doors start to move. */
  .door-paper .aleph { visibility: hidden; }
  .parting .door-paper .aleph { animation: swap-in 1ms linear 760ms forwards; }
  .parting .whole { animation: swap-out 1ms linear 760ms forwards; }

  @keyframes swap-in { to { visibility: visible; } }
  @keyframes swap-out { to { visibility: hidden; } }

  .caption {
    position: absolute;
    top: calc(50% + var(--mark-size) / 2 + 28px);
    left: 0;
    right: 0;
    margin: 0;
    color: var(--light-text-color);
    text-align: center;
    font-family: Lora, serif;
    font-size: clamp(0.9rem, 2.8vmin, 1.25rem);
    line-height: 1.5;
    animation: caption-appear 320ms ease-out;
  }

  /* A fine crease spreads outward from the aleph along the seam, then the doors part on it. */
  .crease {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--door-size) * 1.4143);
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--light-text-color) 30% 70%, transparent);
    opacity: 0;
    transform: translate(-50%, -50%) rotate(45deg) scaleX(0);
    pointer-events: none;
  }

  .parting .crease {
    animation:
      crease-draw 520ms cubic-bezier(0.77, 0, 0.175, 1) 200ms both,
      crease-fade 240ms ease-out 760ms forwards;
  }

  .open { pointer-events: none; }

  .parting .reader-door {
    will-change: transform;
    animation: door-open 720ms cubic-bezier(0.76, 0, 0.24, 1) 760ms both;
  }

  .northeast {
    --door-x: var(--door-travel);
    --door-y: calc(-1 * var(--door-travel));
  }

  .southwest {
    --door-x: calc(-1 * var(--door-travel));
    --door-y: var(--door-travel);
  }

  @keyframes crease-draw {
    from { opacity: 0.4; transform: translate(-50%, -50%) rotate(45deg) scaleX(0); }
    to { opacity: 1; transform: translate(-50%, -50%) rotate(45deg) scaleX(1); }
  }

  @keyframes crease-fade { to { opacity: 0; } }

  @keyframes door-open {
    from { transform: translate3d(0, 0, 0); }
    to { transform: translate3d(var(--door-x), var(--door-y), 0); }
  }

  @keyframes caption-appear { from { opacity: 0; } to { opacity: 1; } }

  @media (prefers-reduced-motion: reduce) {
    :is(.reader-door, .crease, .caption) { animation: none; }
    .open { visibility: hidden; }
  }
</style>

