<script lang="ts">
  import ReaderLoadingMark from '$lib/components/ReaderLoadingMark.svelte'
  import { afterAnimations } from './after-animations.ts'

  // Option 5: the aleph rises to sit above the ark, like the crown over the aron
  // kodesh, while two doors with real thickness swing back into the ark.
  // Light comes up on the reading as they open, then the aleph settles away.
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

<section class="demo-cover ark" class:open class:parting bind:this={cover} role="status" aria-live="polite" aria-hidden={open}>
  <span class="demo-status">Opening your reading…</span>
  <div class="interior" aria-hidden="true"></div>
  <div class="doors" aria-hidden="true">
    <div class="door left"><div class="face"></div><div class="edge"></div></div>
    <div class="door right"><div class="face"></div><div class="edge"></div></div>
  </div>
  <div class="demo-seal" aria-hidden="true">
    <div class="demo-aleph"><ReaderLoadingMark {progress} {step} onfilled={() => { filled = true }} /></div>
    <p class="demo-caption">Opening your reading…</p>
  </div>
</section>

<style>
  .ark { --swing: cubic-bezier(0.6, 0, 0.25, 1); --thickness: clamp(10px, 2.4vmin, 18px); }

  /* The reading starts in the ark's shadow and brightens as the doors open. */
  .interior {
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at 50% 45%, transparent 30%, rgb(0 0 0 / 0.22));
    opacity: 0;
  }

  .doors {
    position: absolute;
    inset: 0;
    perspective: 1100px;
  }

  .door {
    position: absolute;
    top: 0;
    bottom: 0;
    width: calc(50% + 1px);
    transform-style: preserve-3d;
  }

  .left { left: 0; transform-origin: left center; }
  .right { right: 0; transform-origin: right center; }

  .face {
    position: absolute;
    inset: 0;
    background: var(--paper-color);
    backface-visibility: hidden;
  }

  /* Each face darkens a little as it turns from the light. */
  .face::after {
    content: '';
    position: absolute;
    inset: 0;
    background: black;
    opacity: 0;
  }

  /* The door's free edge, standing back from the face, shows its thickness as it turns. */
  .edge {
    position: absolute;
    top: 0;
    bottom: 0;
    width: var(--thickness);
    background: linear-gradient(to right,
      color-mix(in srgb, var(--paper-color), black 22%),
      color-mix(in srgb, var(--paper-color), black 10%));
  }

  .left .edge { right: 0; transform-origin: right center; transform: rotateY(-90deg); }
  .right .edge { left: 0; transform-origin: left center; transform: rotateY(90deg); }

  /* The meeting line appears as the doors unlatch. */
  .left .face { box-shadow: inset -1px 0 0 transparent; transition: box-shadow 200ms ease 300ms; }
  .parting .left .face { box-shadow: inset -1px 0 0 var(--medium-accent-color); }

  .parting .demo-caption { animation: fade-out 250ms ease-out 200ms both; }
  .parting .demo-aleph { animation: rise-to-crown 900ms cubic-bezier(0.45, 0, 0.2, 1) 250ms both; }
  .parting .demo-seal { animation: fade-out 450ms ease-out 1500ms both; }
  .parting .left { animation: swing-left 1100ms var(--swing) 520ms both; }
  .parting .right { animation: swing-right 1100ms var(--swing) 520ms both; }
  .parting .face::after { animation: shade 1100ms var(--swing) 520ms both; }
  .parting .interior { animation: light-up 1300ms ease-out 520ms both; }
  /* The opened doors fade from the edges once the ark is open. */
  .parting .doors { animation: fade-out 300ms ease-out 1400ms both; }

  @keyframes rise-to-crown {
    to { transform: translate(-50%, calc(-50% - 50dvh + 22px + var(--mark-size) * 0.2)) scale(0.4); }
  }

  @keyframes swing-left { to { transform: rotateY(88deg); } }
  @keyframes swing-right { to { transform: rotateY(-88deg); } }
  @keyframes shade { to { opacity: 0.3; } }

  @keyframes light-up {
    from { opacity: 1; }
    to { opacity: 0; }
  }

  @keyframes fade-out { to { opacity: 0; } }
</style>

