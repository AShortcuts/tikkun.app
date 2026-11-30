<script lang="ts">
  // The floating pill. Two identical rows: the real buttons, and a copy in the bubble's colours clipped to the
  // active one. Moving the clip while the labels change width in the same time and curve makes the bubble glide
  // and grow from tab to tab, with each icon and label changing colour exactly at its edge.
  import UiIcon from '../components/UiIcon.svelte'
  import type { IconName } from '../components/icons.ts'

  type Tab = { id: string; label: string; icon: IconName }
  let { tabs, active, onselect }: { tabs: readonly Tab[]; active: string; onselect: (id: string) => void } = $props()
  let widths = $state<number[]>([])
  let pressed = $state<number | null>(null)
  const index = $derived(Math.max(0, tabs.findIndex(tab => tab.id === active)))
</script>

{#snippet body(item: Tab, i: number, ghost: boolean)}
  <span class="body">
    <UiIcon name={item.icon} />
    <span class="lbl">{#if ghost}<span class="txt">{item.label}</span>{:else}<span class="txt" bind:clientWidth={widths[i]}>{item.label}</span>{/if}</span>
  </span>
{/snippet}

<nav class="pill" aria-label="Main" style:--l0={`${widths[0] ?? 0}px`} style:--l1={`${widths[1] ?? 0}px`} style:--l2={`${widths[2] ?? 0}px`}>
  <div class="row">
    {#each tabs as item, i (item.id)}
      <button type="button" class="tab" class:active={i === index} class:pressed={pressed === i} style:--label={`${widths[i] ?? 0}px`}
        aria-current={i === index ? 'page' : undefined} aria-label={item.label} onclick={() => onselect(item.id)}
        onpointerdown={() => { pressed = i }} onpointerup={() => { pressed = null }} onpointercancel={() => { pressed = null }} onpointerleave={() => { pressed = null }}>
        {@render body(item, i, false)}
      </button>
    {/each}
  </div>
  <div class="row ghost" data-active={index} aria-hidden="true">
    {#each tabs as item, i (item.id)}
      <span class="tab" class:active={i === index} class:pressed={pressed === i} style:--label={`${widths[i] ?? 0}px`}>{@render body(item, i, true)}</span>
    {/each}
  </div>
</nav>

<style>
  .pill {
    --pad: 14px; --icon: 22px; --gap: 2px; --closed: calc(var(--pad) * 2 + var(--icon)); --step: calc(var(--closed) + var(--gap));
    --move: 300ms cubic-bezier(0.77, 0, 0.175, 1);
    position: absolute; left: 50%; bottom: max(18px, calc(env(safe-area-inset-bottom) + 10px)); z-index: 10; padding: 4px;
    border-radius: 999px; background: color-mix(in srgb, var(--paper-color) 90%, transparent); box-shadow: 0 8px 28px -8px #0006, 0 0 0 1px var(--medium-accent-color);
    transform: translateX(-50%); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
  }
  .row { display: flex; gap: var(--gap); }
  .tab { display: block; height: 44px; margin: 0; padding: 0 var(--pad); border: 0; border-radius: 999px; background: none; color: var(--light-text-color); font: inherit; font-size: 14px; font-weight: 500; white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .body { display: flex; align-items: center; height: 100%; transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1); }
  .pressed .body { transform: scale(0.92); }
  .tab :global(.ui-icon) { width: var(--icon); height: var(--icon); }
  .lbl { display: block; width: 0; overflow: hidden; transition: width var(--move); }
  .active .lbl { width: var(--label); }
  .txt { display: inline-block; width: max-content; padding-left: 6px; opacity: 0; transition: opacity 100ms ease; }
  .active .txt { opacity: 1; transition: opacity 160ms ease 120ms; }

  /* The bubble: this row is painted in the bubble's colours and clipped to the active tab's rectangle. */
  .ghost { position: absolute; inset: 4px; border-radius: 999px; background: var(--home-ink); pointer-events: none; clip-path: inset(0 var(--r) 0 var(--l) round 22px); transition: clip-path var(--move); }
  .ghost .tab { color: var(--paper-color); }
  .ghost[data-active='0'] { --l: 0px; --r: calc(100% - var(--closed) - var(--l0)); }
  .ghost[data-active='1'] { --l: var(--step); --r: calc(100% - var(--step) - var(--closed) - var(--l1)); }
  .ghost[data-active='2'] { --l: calc(var(--step) * 2); --r: calc(100% - var(--step) * 2 - var(--closed) - var(--l2)); }

  @media (prefers-reduced-motion: reduce) {
    .ghost, .lbl { transition: none; }
  }
</style>
