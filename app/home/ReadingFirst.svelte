<script lang="ts">
  import { fromISODateString } from '../calendar-model/utils.ts'
  import MobileAliyahChoices from '../components/MobileAliyahChoices.svelte'
  import ReadingDateGrid from '../components/ReadingDateGrid.svelte'
  import UiIcon from '../components/UiIcon.svelte'
  import {
    calendarReading, inCalendarRange, serviceNames, shortDate,
    type Calendar, type CalendarSelection,
  } from '../components/mobile-calendar.ts'

  let { calendar, selection = $bindable(), israel, chooseRegion, go }: {
    calendar: Calendar
    selection: CalendarSelection & { serviceId?: string }
    israel: boolean
    chooseRegion: () => void
    go: (hash: string) => void
  } = $props()

  let grid = $state<ReadingDateGrid>()
  let fullOpen = $state(false)
  const day = $derived(calendar.select(selection.civil))
  const service = $derived(day.services.find(item => item.id === selection.serviceId) ?? day.services[0])
  const reading = $derived(service && calendarReading(calendar, day.civil, service))
  const next = $derived(calendar.next(day.civil))

  function choose(civil: string, serviceId?: string) {
    selection = { civil, month: selection.month, serviceId }
    fullOpen = false
  }

  function navigateLink(event: MouseEvent, href: string) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    go(href)
  }
</script>

<section class="reading-first" aria-label="Read by Date">
  <header>
    <h1>My Space</h1>
    <button type="button" class="expand" aria-expanded={selection.month} onclick={() => grid?.changeMode()}>
      <UiIcon name="calendar" />{selection.month ? 'Show week' : 'Read by Date'}
    </button>
  </header>
  <div class="reading-paper">
    <div class="stamp" aria-live="polite" aria-atomic="true">
      <time datetime={day.civil}>{shortDate.format(fromISODateString(day.civil))} · {day.hebrewLabel}</time>
      {#if service} · {serviceNames[service.service]}{/if}
    </div>
    {#if reading && service}
      <a class="reading-name" href={service.href} onclick={event => navigateLink(event, service.href)}>
        <span>{reading.english}</span>
        <strong lang="he" dir="rtl">{reading.hebrew}</strong>
      </a>
      {#if day.services.length > 1}
        <fieldset class="services" aria-label="Service">
          {#each day.services as option (option.id)}
            <button type="button" aria-pressed={option.id === service.id}
              onclick={() => choose(day.civil, option.id)}>{serviceNames[option.service]}</button>
          {/each}
        </fieldset>
      {/if}
    {:else}
      <p>No Torah reading on this date.</p>
      {#if inCalendarRange(next.civil)}
        <button class="next" type="button" onclick={() => choose(next.civil)}>
          {shortDate.format(fromISODateString(next.civil))} · {next.services[0].title.en}
          <UiIcon name="arrowRight" />
        </button>
      {/if}
    {/if}

    <ReadingDateGrid bind:this={grid} space {calendar} bind:selection
      {israel} {chooseRegion} {choose} nextCivil={next.civil} />

    {#if service && reading}
      {#key service.id}
        <div class="choices">
          {#if service.weekday}
            <MobileAliyahChoices full={[]} short={reading.short} showShort {navigateLink} />
          {:else}
            <MobileAliyahChoices full={reading.full} short={reading.short} {navigateLink} />
          {/if}
          <a class="read" href={service.href} onclick={event => navigateLink(event, service.href)}>
            <UiIcon name="bookText" />Read {reading.english}
          </a>
          {#if service.weekday && reading.full.length}
            <button type="button" class="companion" aria-expanded={fullOpen} onclick={() => fullOpen = !fullOpen}>
              {reading.fullLabel}<UiIcon name={fullOpen ? 'chevronUp' : 'chevronDown'} />
            </button>
            {#if fullOpen}
              <MobileAliyahChoices full={reading.full} short={[]} {navigateLink} />
            {/if}
          {/if}
        </div>
      {/key}
    {/if}
  </div>
</section>

<style>
  .reading-first {
    --mobile-parsha-text-color: var(--text-color);
    margin-bottom: 24px;
  }
  header, .reading-name, .companion {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  header {
    min-height: 42px;
    margin-bottom: 18px;
  }
  h1 {
    margin: 0;
    font: 400 32px/1.1 Lora, Georgia, serif;
    letter-spacing: -0.01em;
    color: var(--home-ink);
  }
  button, a {
    color: inherit;
    font: inherit;
    background: transparent;
    border: 0;
    text-decoration: none;
    cursor: pointer;
    padding: 0;
    margin: 0;
    -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible, a:focus-visible {
    outline: 2px solid var(--home-accent);
    outline-offset: 2px;
  }
  .expand, .next, .read {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    font-size: 14px;
    color: var(--home-accent);
  }
  .expand :global(.ui-icon), .companion :global(.ui-icon) {
    width: 16px;
    height: 16px;
  }
  .reading-paper {
    padding: 18px 16px 16px;
    border-radius: 14px;
    background: var(--paper-color);
  }
  .stamp {
    color: color-mix(in srgb, var(--page-ink-color) 80%, transparent);
    font-size: 13px;
    letter-spacing: -0.008em;
  }
  .reading-name {
    min-height: 42px;
    margin-top: 6px;
    color: var(--home-ink);
    font: 400 29px/1.16 Lora, Georgia, serif;
    letter-spacing: -0.025em;
    overflow-wrap: anywhere;
  }
  .reading-name strong {
    max-width: 48%;
    font: 400 40px/1.24 ShlomosemiStam, serif;
    letter-spacing: normal;
  }
  p { margin: 12px 0 0; font-size: 16px }
  .services {
    display: flex;
    margin: 8px 0 0;
    min-width: 0;
    border: 0;
    border-radius: 11px;
    padding: 3px;
    gap: 3px;
    background: var(--light-accent-color);
  }
  .services button {
    flex: 1;
    min-height: 40px;
    font-size: 13px;
    font-weight: 500;
    border-radius: 9px;
  }
  .services button[aria-pressed=true] {
    color: var(--home-ink);
    background: var(--paper-color);
    box-shadow: 0 1px 4px #0002;
  }
  .choices {
    display: grid;
    gap: 3px;
    margin-top: 4px;
    grid-template-columns: minmax(0, 1fr);
  }
  .choices :global(.mobile-aliyah-links a) {
    padding: 4px 2px;
    font-size: 13px;
    line-height: 1.23;
    min-height: 42px;
  }
  .choices :global(.full-choices) { margin-top: 10px }
  .choices :global(.disclosure button) { font-size: 13px; letter-spacing: -0.015em }
  .choices :global(.disclosure .explain) { width: 34px }
  .read {
    width: 100%;
    min-height: 49px;
    margin: 13px 0 7px;
    padding: 8px 16px;
    gap: 8px;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    background: var(--reading-action);
    color: white;
    border-radius: 14px;
    transition: transform 140ms var(--ease-out);
  }
  .read:active { transform: scale(0.97) }
  .companion { font-size: 14px; font-weight: 600; min-height: 42px }
  @media (max-width: 350px) {
    h1 { font-size: 28px }
    .reading-paper { padding-inline: 11px }
    .stamp, .choices :global(.disclosure button), .choices :global(.mobile-aliyah-links a) { font-size: 12px }
    .expand { font-size: 13px }
  }
  @media (prefers-reduced-motion: reduce) {
    .read { transition: none }
  }
</style>
