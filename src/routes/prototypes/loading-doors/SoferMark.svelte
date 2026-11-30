<script lang="ts">
  import { READER_ALEPH_PATH as aleph } from '$lib/components/reader-loading.ts'

  // The aleph is written stroke by stroke as loading progresses: the body, its
  // tip, the upper yud, then the lower leg. Each pen stroke reveals the real glyph.
  let { progress, onfilled }: { progress: number; onfilled?: () => void } = $props()
  const maskId = $props.id()
  const strokes = [
    { d: 'M 4.1 1.0 L 4.3 3.2 L 11.3 12.6', width: 3.6, from: 0, to: 0.45 },
    { d: 'M 11.3 11.8 L 12.2 9.3', width: 1.2, from: 0.45, to: 0.52 },
    { d: 'M 9.7 1.0 L 9.7 2.4 Q 10.2 3.6 9.8 4.8 L 8.9 7.0', width: 3.8, from: 0.52, to: 0.76 },
    { d: 'M 5.3 6.6 L 5.0 13.3 M 5.2 11.2 C 6.6 10.8 7.9 11.2 6.6 14.1', width: 2.2, from: 0.76, to: 1 },
  ]
  const PEN_MS = 600

  function drawn(from: number, to: number) {
    return Math.min(1, Math.max(0, (progress - from) / (to - from)))
  }

  // Report filled once the last stroke has finished drawing.
  $effect(() => {
    if (progress < 1 || !onfilled) return
    const timer = setTimeout(onfilled, PEN_MS)
    return () => clearTimeout(timer)
  })
</script>

<svg class="reader-loading-mark sofer-mark" viewBox="0 0 16 16" focusable="false" aria-hidden="true" style:--pen-ms="{PEN_MS}ms">
  <mask id="{maskId}-pen" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16">
    {#each strokes as stroke (stroke.d)}
      {@const length = drawn(stroke.from, stroke.to)}
      <path
        d={stroke.d}
        pathLength="1"
        stroke-width={stroke.width}
        stroke-dashoffset={1 - length}
        opacity={length > 0 ? 1 : 0}
      />
    {/each}
  </mask>
  <path class="track" d={aleph} />
  <path class="ink" d={aleph} mask="url(#{maskId}-pen)" />
</svg>

<style>
  .sofer-mark { display: block; }

  mask path {
    fill: none;
    stroke: white;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 1 1;
    transition: stroke-dashoffset var(--pen-ms) cubic-bezier(0.4, 0, 0.2, 1);
  }

  .track { fill: currentColor; opacity: 0.09; }
  .ink { fill: currentColor; }
</style>

