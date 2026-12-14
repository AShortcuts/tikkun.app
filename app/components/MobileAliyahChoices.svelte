<script lang="ts">
  import { weekdayExplanation, weekdayLabel } from '../calendar-model/weekday.ts'
  import type { ParshaAliyahChoice } from './parsha-picker-model.ts'
  import UiIcon from './UiIcon.svelte'

  let { full, fullLabel = '', short, showShort = false, navigateLink }: {
    full: ParshaAliyahChoice[]
    fullLabel?: string
    short: ParshaAliyahChoice[]
    showShort?: boolean
    navigateLink: (event: MouseEvent, href: string) => void
  } = $props()

  let expanded = $state<boolean>()
  let explain = $state(false)
  const open = $derived(expanded ?? showShort)
</script>

{#snippet capsules(choices: ParshaAliyahChoice[], name: string)}
  <div class="mobile-aliyah-links" dir="ltr">
    {#each choices as choice (choice.href)}
      {@const label = choice.capsule ?? choice.label}
      <a href={choice.href} aria-label={`${name}, ${label}`}
        onclick={event => navigateLink(event, choice.href)}><span>{label}</span></a>
    {/each}
  </div>
{/snippet}

{#if full.length}
  <div class="full-choices">
    {#if fullLabel}<h3 class="mobile-aliyah-choices-heading">{fullLabel}</h3>{/if}
    {@render capsules(full, fullLabel || 'Choose Aliyah')}
  </div>
{/if}
{#if short.length}
  <div class="short-choices">
    <div class="disclosure">
      <button type="button" aria-expanded={open} onclick={() => expanded = !open}>
        <UiIcon name="chevronDown" />
        <span>{weekdayLabel}</span>
      </button>
      <button type="button" class="explain" aria-label="Why prior Shabbat?" aria-expanded={explain}
        onclick={() => explain = !explain}><UiIcon name="info" /></button>
    </div>
    {#if explain}<p>{weekdayExplanation}</p>{/if}
    {#if open}{@render capsules(short, weekdayLabel)}{/if}
  </div>
{/if}

<style>
  @layer feature {
    .mobile-aliyah-links {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0.38rem;
    }

    .mobile-aliyah-links a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      grid-column: span 2;
      min-height: 2.6rem;
      padding: 0.6rem 0.72rem;
      border: 1px solid color-mix(in srgb, var(--mobile-parsha-text-color) 28%, transparent);
      border-radius: 999px;
      color: var(--mobile-parsha-text-color);
      font-size: 0.75rem;
      line-height: 1.25;
      text-align: center;
      text-decoration: none;
      transition:
        background-color var(--reader-motion-color) var(--reader-ease-standard),
        border-color var(--reader-motion-color) var(--reader-ease-standard),
        transform var(--reader-motion-fast) var(--reader-ease-out);
    }

    /* Three capsules per row; a short final row stretches to the full width
       (for example שביעי and מפטיר side by side). */
    .mobile-aliyah-links a:nth-child(3n + 1):nth-last-child(2),
    .mobile-aliyah-links a:nth-child(3n + 2):last-child {
      grid-column: span 3;
    }

    .mobile-aliyah-links a:nth-child(3n + 1):last-child {
      grid-column: 1 / -1;
    }
  }

  .full-choices {
    display: grid;
    gap: 0.7rem;
  }
  .disclosure {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  button {
    font: inherit;
    font-weight: 600;
    line-height: 1.35;
    color: var(--mobile-parsha-text-color);
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    text-align: start;
    font-size: 0.78rem;
  }
  button:first-child {
    flex: 1;
  }
  button :global(.ui-icon) {
    flex: none;
    width: 1rem;
    height: 1rem;
  }
  button[aria-expanded='false']:first-child :global(.ui-icon) {
    transform: rotate(-90deg);
  }
  .explain {
    width: 44px;
    justify-content: flex-end;
    padding-right: 0.3rem;
  }
  p {
    font-size: 0.8rem;
    line-height: 1.48;
    margin: 0 0 0.75rem;
  }
</style>
