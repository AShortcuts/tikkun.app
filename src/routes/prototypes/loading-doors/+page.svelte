<script lang="ts">
  import { onMount } from 'svelte'
  import '../../../../css/master.css'
  import './demo-cover.css'
  import ReaderLoadingDoors from '$lib/components/ReaderLoadingDoors.svelte'
  import WholeAlephDoors from './WholeAlephDoors.svelte'
  import CreasedSplitDoors from './CreasedSplitDoors.svelte'
  import ScrollRollDoors from './ScrollRollDoors.svelte'
  import GildedDoors from './GildedDoors.svelte'
  import ArkDoors from './ArkDoors.svelte'
  import LuchotDoors from './LuchotDoors.svelte'
  import ParochetDoors from './ParochetDoors.svelte'
  import PageTurnDoors from './PageTurnDoors.svelte'
  import AngledDoors from './AngledDoors.svelte'
  import genesis from '../../../../text/pages/torah/1.json'

  const options = [
    { id: 'current', name: 'Current', component: ReaderLoadingDoors, written: false },
    { id: 'whole', name: '1 · Lift', component: WholeAlephDoors, written: false },
    { id: 'split', name: '2 · Split', component: CreasedSplitDoors, written: false },
    { id: 'scroll', name: '3 · Scroll', component: ScrollRollDoors, written: false },
    { id: 'gilded', name: '4 · Gilded welcome', component: GildedDoors, written: false },
    { id: 'ark', name: '5 · Ark doors', component: ArkDoors, written: false },
    { id: 'luchot', name: '6 · Luchot', component: LuchotDoors, written: false },
    { id: 'parochet', name: '7 · Parochet', component: ParochetDoors, written: false },
    { id: 'sofer', name: '8 · Sofer, then scroll', component: ScrollRollDoors, written: true },
    { id: 'page', name: '9 · Page turn', component: PageTurnDoors, written: false },
    { id: 'angled', name: '10 · Angled doors', component: AngledDoors, written: false },
  ] as const
  type Option = typeof options[number]['id']

  // Startup progress as the reader reports it: real steps, then ready once complete.
  const progressSteps = [
    { at: 0, progress: 0.25 },
    { at: 500, progress: 0.45 },
    { at: 1000, progress: 0.7 },
    { at: 1500, progress: 0.9 },
    { at: 1900, progress: 1 },
  ]
  const lines = genesis.map(line => line.text.flat().join(' '))

  let option = $state<Option>('scroll')
  let theme = $state('light')
  let slow = $state(false)
  let run = $state(0)
  let progress = $state(0)
  let showing = $state(true)
  const speed = $derived(slow ? 0.25 : 1)
  const chosen = $derived(options.find(choice => choice.id === option) ?? options[0])
  const Doors = $derived(chosen.component)

  function replay() {
    run += 1
    progress = 0
    showing = true
  }

  $effect(() => {
    document.documentElement.dataset.readerTheme = theme
  })

  // Each replay walks through the startup steps; slow motion stretches the timeline.
  $effect(() => {
    void run
    const timers = progressSteps.map(({ at, progress: next }) =>
      setTimeout(() => { progress = next }, at / speed))
    return () => timers.forEach(clearTimeout)
  })

  // Slow motion also applies to every CSS animation and transition on the page.
  onMount(() => {
    let frame = requestAnimationFrame(function pace() {
      for (const animation of document.getAnimations()) animation.playbackRate = speed
      frame = requestAnimationFrame(pace)
    })
    return () => cancelAnimationFrame(frame)
  })
</script>

<svelte:head>
  <title>Loading doors — Tikkun Reader</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="reading" dir="rtl" lang="he">
  {#each lines as line, index (index)}<p>{line}</p>{/each}
</main>

{#key `${option}-${run}`}
  {#if showing}
    {#if chosen.written}
      <ScrollRollDoors open={progress >= 1} {progress} step={0.15} written oncomplete={() => { showing = false }} />
    {:else}
      <Doors open={progress >= 1} {progress} step={0.15} oncomplete={() => { showing = false }} />
    {/if}
  {/if}
{/key}

<div class="controls" role="toolbar" aria-label="Loading animation demo">
  <select class="option" aria-label="Option" bind:value={option} onchange={replay}>
    {#each options as choice (choice.id)}
      <option value={choice.id}>{choice.name}</option>
    {/each}
  </select>
  <select aria-label="Theme" bind:value={theme}>
    <option value="light">Light</option>
    <option value="sepia">Sepia</option>
    <option value="dark">Dark</option>
  </select>
  <label><input type="checkbox" bind:checked={slow} onchange={replay} /> Slow</label>
  <button type="button" class="replay" onclick={replay}>Replay</button>
</div>

<style>
  .reading {
    height: 100%;
    overflow: auto;
    padding: 12vh max(1.5rem, calc(50vw - 18rem)) 8rem;
    background: var(--paper-color);
    color: var(--reader-ink-color);
    font-family: ShlomosemiStam, serif;
    font-size: clamp(1.35rem, 4.6vw, 1.9rem);
    line-height: 1.7;
    text-align: justify;
  }

  .controls {
    position: fixed;
    z-index: 500;
    left: 50%;
    bottom: max(1rem, env(safe-area-inset-bottom));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: max-content;
    max-width: calc(100vw - 1.5rem);
    padding: 0.45rem;
    border: 1px solid var(--medium-accent-color);
    border-radius: 1.4rem;
    background: color-mix(in srgb, var(--paper-color) 88%, transparent);
    backdrop-filter: blur(12px);
    color: var(--text-color);
    font-size: 0.85rem;
    transform: translateX(-50%);
  }

  button, select {
    border: 0;
    border-radius: 0.8rem;
    padding: 0.45rem 0.75rem;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  select, .replay { background: var(--light-accent-color); }

  .option { color: var(--page-ink-color); }

  label {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0 0.3rem;
    cursor: pointer;
  }
</style>

