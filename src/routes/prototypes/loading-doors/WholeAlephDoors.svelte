<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'

  // Option 1: the doors carry only paper. One whole aleph sits above them and
  // lifts away as they part, so the letter is never cut.
  let { open, progress, step, oncomplete }: {
    open: boolean
    progress: number
    step: number
    oncomplete: () => void
  } = $props()
  let upperDoor: HTMLDivElement | undefined = $state()
  let filled = $state(false)
  const parting = $derived(open && filled)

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
  <div class="reader-door northeast" bind:this={upperDoor} aria-hidden="true"><div class="door-paper"></div></div>
  <div class="reader-door southwest" aria-hidden="true"><div class="door-paper"></div></div>
  <div class="seal" aria-hidden="true">
    <div class="aleph"><ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} /></div>
    <p class="caption">Opening your reading…</p>
  </div>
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
     anti-aliased edge always lies over solid upper-door paper: no hairline. */
  .southwest .door-paper {
    clip-path: polygon(0 0, 2px 0, 100% calc(100% - 2px), 100% 100%, 0 100%);
  }

  .seal {
    position: absolute;
    inset: 0;
    pointer-events: none;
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

  .open { pointer-events: none; }

  /* Hold on the full aleph, then it rises and dissolves as the doors begin to part. */
  .parting .seal {
    animation: seal-lift 640ms cubic-bezier(0.33, 0, 0.2, 1) 300ms both;
  }

  .parting .reader-door {
    will-change: transform;
    animation: door-open 720ms cubic-bezier(0.76, 0, 0.24, 1) 420ms both;
  }

  .northeast {
    --door-x: var(--door-travel);
    --door-y: calc(-1 * var(--door-travel));
  }

  .southwest {
    --door-x: calc(-1 * var(--door-travel));
    --door-y: var(--door-travel);
  }

  @keyframes seal-lift {
    to { opacity: 0; transform: scale(1.05); filter: blur(3px); }
  }

  @keyframes door-open {
    from { transform: translate3d(0, 0, 0); }
    to { transform: translate3d(var(--door-x), var(--door-y), 0); }
  }

  @keyframes caption-appear { from { opacity: 0; } to { opacity: 1; } }

  @media (prefers-reduced-motion: reduce) {
    :is(.reader-door, .seal, .caption) { animation: none; }
    .open { visibility: hidden; }
  }
</style>

