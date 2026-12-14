<script lang="ts">
  import { untrack } from 'svelte'
  import ReadingDateGrid from './ReadingDateGrid.svelte'
  import { fromISODateString } from '../calendar-model/utils.ts'
  import { trackAnalytics } from '../analytics/client.ts'
  import {
    calendarReading, inCalendarRange, serviceNames, shortDate,
    type Calendar, type CalendarSelection,
  } from './mobile-calendar.ts'
  import MobileAliyahChoices from './MobileAliyahChoices.svelte'
  import type { ParshaPickerComingUpEntry } from './parsha-picker-model.ts'
  import UiIcon from './UiIcon.svelte'

  let { calendar, selection = $bindable(), navigateLink, upcoming, dateFormat, israel, chooseRegion }: {
    calendar: Calendar
    selection: CalendarSelection
    navigateLink: (event: MouseEvent, href: string) => void
    upcoming: ParshaPickerComingUpEntry[]
    dateFormat: Intl.DateTimeFormat
    israel: boolean
    chooseRegion: () => void
  } = $props()

  let grid = $state<ReadingDateGrid>()
  let details = $state(untrack(() => selection.month))
  let choicesOpen = $state(true)
  let serviceId = $state('')
  const result = $derived(calendar.select(selection.civil))
  const service = $derived(result.services.find(item => item.id === serviceId) ?? result.services[0])
  const reading = $derived(service && calendarReading(calendar, selection.civil, service))
  const next = $derived(calendar.next(selection.civil))

  function choose(civil: string) {
    details = true
    choicesOpen = true
    serviceId = ''
    selection = { ...selection, civil }
  }

  function changeMode() {
    if (!selection.month) details = true
    void grid?.changeMode()
  }

  function openReading(event: MouseEvent) {
    if (!service) return
    const position = upcoming.findIndex(item => item.id === service?.id) + 1
    if (position === 1 || position === 2 || position === 3)
      trackAnalytics('coming_up_select', { position })
    navigateLink(event, service.href)
  }
</script>

<section class="mobile-library-section reading-calendar" dir="ltr" aria-label="Coming Up">
  <div class="mobile-library-section-heading">
    <h2>Coming Up</h2>
    <button class="expand" type="button" aria-expanded={selection.month} onclick={changeMode}>
      <UiIcon name="calendar" />{selection.month ? 'Show week' : 'Read by Date'}
    </button>
  </div>
  <ol class="mobile-coming-up">
    {#each upcoming as reading, index (reading.id)}
      <li>
        <a
          href={reading.href}
          onclick={(event) => {
            trackAnalytics('coming_up_select', { position: (index + 1) as 1 | 2 | 3 })
            navigateLink(event, reading.href)
          }}
        >
          <strong dir="rtl">{reading.label}</strong>
          <time datetime={reading.date.toISOString()}>
            {dateFormat.format(reading.date)}
          </time>
        </a>
      </li>
    {/each}
  </ol>

  <ReadingDateGrid bind:this={grid} {calendar} bind:selection {choose}
    active={details} deselect={() => details = false}
    nextCivil={next.civil} {israel} {chooseRegion} />

  {#if details}
    <div class="mobile-parsha-card reading" class:is-expanded={!!reading && choicesOpen}>
      <div class="date" aria-live="polite" aria-atomic="true">
        <time datetime={result.civil}>{shortDate.format(fromISODateString(result.civil))} · {result.hebrewLabel}</time>
        {#if service} · {serviceNames[service.service]}{/if}
      </div>
      {#if service && reading}
        <div class="mobile-parsha-card-row">
          <a class="mobile-parsha-card-link" href={service.href} onclick={openReading}>
            <span class="mobile-parsha-title">
              <span lang="en">{reading.english}</span>
              <strong lang="he" dir="rtl">{reading.hebrew}</strong>
            </span>
          </a>
          <button class="mobile-parsha-aliyah-toggle" type="button"
            aria-label={`Choose aliyah for ${reading.english} on ${result.civil}`}
            aria-expanded={choicesOpen} onclick={() => choicesOpen = !choicesOpen}>
            <UiIcon name="chevronDown"/>
          </button>
        </div>
        <div class="choices" hidden={!choicesOpen}>
          {#if result.services.length > 1}
            <div class="services mobile-aliyah-groups">
              {#each result.services as option (option.id)}
                <button type="button" class:is-active={service.id === option.id}
                  aria-pressed={service.id === option.id}
                  onclick={() => serviceId = option.id}>{serviceNames[option.service]}</button>
              {/each}
            </div>
          {/if}
          {#key service.id}
            <MobileAliyahChoices full={reading.full} fullLabel={reading.fullLabel} short={reading.short}
              showShort={true} {navigateLink} />
          {/key}
        </div>
      {:else}
        <p>No Torah reading on this date.</p>
        {#if inCalendarRange(next.civil)}
          <button class="next" type="button" onclick={() => choose(next.civil)}>
            {shortDate.format(fromISODateString(next.civil))} · {next.services[0].title.en} <UiIcon name="arrowRight" />
          </button>
        {/if}
      {/if}
    </div>
  {/if}
</section>

<style>
  .mobile-library-section-heading {
    align-items: center;
  }
  .expand, .next {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.32rem;
    padding: 0;
    min-height: 44px;
    border: 0;
    background: transparent;
    color: var(--text-color);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .expand {
    margin-block: -0.5rem;
    font-weight: 620;
  }
  .expand :global(svg), .next :global(svg) {
    width: 1rem;
    height: 1rem;
    flex: none;
  }
  .reading .mobile-parsha-title > span { white-space: normal; overflow-wrap: anywhere }
  .date { font-size: 0.72rem; padding: 0.75rem 0.85rem 0; color: var(--mobile-parsha-text-color) }
  .reading .mobile-parsha-card-link { min-height: 3rem }
  .reading .mobile-parsha-title > strong { white-space: normal; max-width: 9rem }
  .choices:not([hidden]) { display: grid; gap: 0.7rem; padding: 0 0.7rem 0.75rem }
  .reading p { font-size: 0.9rem; margin: 0.7rem 0.85rem 0 }
  .next { margin-inline: 0.85rem }
</style>
