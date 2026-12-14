<script lang="ts">
  import { tick } from 'svelte'
  import { fromISODateString, toISODateString } from '../calendar-model/utils.ts'
  import { calendarPage, shiftCalendar, inCalendarRange, type Calendar, type CalendarSelection } from './mobile-calendar.ts'
  import UiIcon from './UiIcon.svelte'

  let { calendar, selection = $bindable(), choose: onChoose, active = true, deselect,
    nextCivil, israel, chooseRegion, space = false }: {
    calendar: Calendar
    selection: CalendarSelection
    choose: (civil: string) => void
    active?: boolean
    deselect?: () => void
    nextCivil: string
    israel: boolean
    chooseRegion: () => void
    space?: boolean
  } = $props()

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const today = toISODateString(new Date())
  let grid = $state<HTMLDivElement>()
  let dateInput = $state<HTMLInputElement>()
  let jumpOpen = $state(false)
  const page = $derived(calendarPage(calendar, selection.civil, selection.month))
  const previousPage = $derived(shiftCalendar(selection.civil, selection.month ? -1 : -7, selection.month))
  const nextPage = $derived(shiftCalendar(selection.civil, selection.month ? 1 : 7, selection.month))

  function choose(civil: string) {
    jumpOpen = false
    onChoose(civil)
  }

  function toggleDay(civil: string) {
    if (active && civil === selection.civil && deselect) {
      jumpOpen = false
      deselect()
    } else {
      choose(civil)
    }
  }

  export async function changeMode() {
    const height = grid?.offsetHeight
    jumpOpen = false
    selection = { ...selection, month: !selection.month }
    await tick()
    if (!grid || !height || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    grid.animate([{ height: `${height}px` }, { height: `${grid.offsetHeight}px` }],
      { duration: 280, easing: 'cubic-bezier(.22,.75,.24,1)' })
  }

  async function move(event: KeyboardEvent, civil: string) {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 7, ArrowUp: -7 }
    const offset = offsets[event.key]
    if (event.metaKey || event.altKey || event.ctrlKey || !offset) return
    event.preventDefault()
    event.stopPropagation()
    const destination = shiftCalendar(civil, offset)
    if (inCalendarRange(destination)) choose(destination)
    await tick()
    grid?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }

</script>

<div class="calendar" class:mobile-parsha-card={!space} class:space>
  <div class="month-nav">
    <button type="button" aria-label={selection.month ? 'Previous month' : 'Previous week'}
      disabled={!inCalendarRange(previousPage)} onclick={() => choose(previousPage)}>
      <UiIcon name={space ? 'chevronLeft' : 'chevronDown'} />
    </button>
    <button type="button" class="month-title" aria-label={`Choose a date in ${page.title}`}
      aria-expanded={jumpOpen} onclick={async () => {
        jumpOpen = !jumpOpen
        await tick()
        dateInput?.focus()
      }}>
      <strong>{page.title}</strong>
      {#if selection.month}<small>{page.hebrew}</small>{/if}
    </button>
    <button type="button" aria-label={selection.month ? 'Next month' : 'Next week'}
      disabled={!inCalendarRange(nextPage)} onclick={() => choose(nextPage)}>
      <UiIcon name={space ? 'chevronLeft' : 'chevronDown'} />
    </button>
  </div>
  {#if jumpOpen}
    <form onsubmit={event => {
      event.preventDefault()
      if (!dateInput?.value) return
      if (toISODateString(fromISODateString(dateInput.value)) !== dateInput.value) {
        dateInput.setCustomValidity('Choose a date that exists in this time zone.')
        dateInput.reportValidity()
        return
      }
      choose(dateInput.value)
    }}>
      <input type="date" aria-label="Reading date" bind:this={dateInput} required value={selection.civil}
        oninput={event => event.currentTarget.setCustomValidity('')}
        min="0001-01-01" max="9999-12-31" />
      <button type="submit">Show date</button>
    </form>
  {/if}
  <div class="days" bind:this={grid}>
    {#each weekdays as weekday (weekday)}
      <span aria-hidden="true">{weekday}</span>
    {/each}
    {#each page.days as day, index (day.civil)}
      <button type="button" style:grid-column-start={index === 0 ? page.offset + 1 : undefined}
        data-day={day.civil} class:marked={day.reading} disabled={!inCalendarRange(day.civil)}
        aria-label={`${day.label}, ${day.reading ? 'Torah reading' : 'no Torah reading'}`}
        aria-pressed={active && day.civil === selection.civil} aria-current={day.civil === today ? 'date' : undefined}
        tabindex={day.civil === selection.civil ? 0 : -1}
        onkeydown={event => move(event, day.civil)} onclick={() => toggleDay(day.civil)}>
        <span>{day.number}</span>
      </button>
    {/each}
  </div>
  {#if selection.month}
    <div class="jump">
      <button type="button" onclick={() => choose(toISODateString(new Date()))}>Today</button>
      <button type="button" class="region" onclick={chooseRegion}>
        <UiIcon name="globe" />{israel ? 'Israel' : 'Diaspora'}
      </button>
      <button type="button" disabled={!inCalendarRange(nextCivil)} onclick={() => choose(nextCivil)}>Next reading <UiIcon name={space ? 'chevronLeft' : 'chevronDown'} /></button>
    </div>
  {/if}
</div>

<style>
  .calendar button {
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
  .calendar :global(svg) {
    width: 1rem;
    height: 1rem;
    flex: none;
  }
  .calendar {
    padding: 0 0.4rem 0.24rem;
  }
  .month-nav, .jump, form {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .month-nav button { min-width: 44px }
  .month-nav button:first-child :global(svg) { transform: rotate(90deg) }
  .month-nav button:last-child :global(svg), .jump button:last-child :global(svg) { transform: rotate(-90deg) }
  .month-title { flex-direction: column; gap: 0.1rem; padding-block: 0.3rem }
  .month-title strong { font-size: 0.88rem }
  .month-title small {
    font-size: 0.72rem;
    color: var(--light-text-color);
  }
  form { justify-content: center; gap: 0.65rem }
  input {
    min-width: 0;
    padding: 0.4rem;
    font: inherit;
    color: inherit;
    background: var(--paper-color);
    border: 1px solid var(--medium-accent-color);
    border-radius: 8px;
  }
  .days {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    text-align: center;
    font-variant-numeric: tabular-nums;
    overflow: clip;
  }
  .days > span {
    font-size: 0.66rem;
    color: var(--light-text-color);
    text-transform: uppercase;
    font-weight: 720;
    letter-spacing: 0.07em;
  }
  .days button { min-width: 0; font-size: 0.88rem }
  .jump button { font-weight: 570; font-size: 0.76rem }
  .calendar button:disabled { opacity: 0.45; cursor: default }
  .days button:focus-visible { outline-offset: -2px }
  .days button span {
    position: relative;
    display: grid;
    place-items: center;
    width: min(100%, 2.25rem);
    height: 2.25rem;
    border-radius: 10px;
  }
  .space .days > span {
    padding-bottom: 4px;
    font-size: 11px;
    line-height: 18px;
    font-weight: 620;
    letter-spacing: 0.055em;
  }
  .space .days button { font-size: 15px }
  .space .days button span { border-radius: 50% }
  .days button[aria-pressed=true] span {
    background: color-mix(in srgb, var(--paper-color) 84%, var(--reader-focus-color) 16%);
    box-shadow: inset 0 0 0 1px var(--reader-focus-color);
    font-weight: 680;
  }
  .days button[aria-current=date]:not([aria-pressed=true]) span {
    font-weight: 700;
    background: var(--medium-accent-color);
    color: var(--text-color);
  }
  .marked span::after {
    content: '';
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
    bottom: 3px;
  }
  .jump { border-top: 1px solid var(--medium-accent-color); padding: 0 0.5rem }

  .calendar.space {
    margin-top: 13px;
    padding: 6px 0 8px;
    border-block: 1px solid var(--medium-accent-color);
  }
  .space .month-nav { margin: 0 -7px 4px }
  .space .month-nav button:first-child :global(svg) { transform: none }
  .space .month-nav button:last-child :global(svg),
  .space .jump button:last-child :global(svg) { transform: rotate(180deg) }
  .space .month-title strong { font-size: 15px; font-weight: 600 }
  .space .month-title small { font-size: 12px }
  .space .days { margin-inline: -5px }
  .space .days button[aria-pressed=true] span {
    background: var(--home-ink);
    color: var(--paper-color);
    box-shadow: none;
    font-weight: 600;
  }
  .space .days button[aria-current=date]:not([aria-pressed=true]) span {
    color: var(--home-accent);
    background: var(--light-accent-color);
  }
  .space .jump { padding: 0; margin-top: 2px; border-top: 0 }
  .space .jump button {
    font-size: 13px;
    font-weight: 500;
    color: var(--home-accent);
    gap: 4px;
  }
  .space .jump .region { color: var(--light-text-color) }
  .space .jump :global(svg) { width: 15px; height: 15px }
  .space input { font-size: 16px }
  @media (max-width: 350px) {
    .space .jump button { font-size: 12px }
    .space .days button span { width: 33px; height: 33px }
  }
</style>
