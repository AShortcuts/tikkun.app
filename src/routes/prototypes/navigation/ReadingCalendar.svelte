<script lang="ts">
  // The weeks between now and the Shabbat you read, with what you did and what arrived marked, then said in words.
  // month is the desktop form: at least five whole weeks in roomy cells, with each Shabbat's parsha named.
  import { aliyahNames, sample } from './data.ts'

  let { target, parsha, aliyot, reminders = true, compact = false, month = false, show = 'both', shabbatot = [] }: {
    target: Date; parsha: string; aliyot: number[]; reminders?: boolean; compact?: boolean; month?: boolean
    show?: 'both' | 'days' | 'journal'; shabbatot?: { date: Date; name: string }[]
  } = $props()
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dayOf = (offset: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
  const sameDay = (a: Date, b: Date) => a.getTime() === b.getTime()
  const events = sample.journal.map(entry => ({ ...entry, date: dayOf(entry.dayOffset) }))
  const start = dayOf(-today.getDay())
  const reminderTime = sample.preparing.reminder.replace(/^.*at /, '')
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'short' })
  const days = $derived.by(() => {
    const untilTarget = Math.round((target.getTime() - start.getTime()) / 86_400_000) + 1
    const length = month ? Math.max(35, Math.ceil(untilTarget / 7) * 7) : untilTarget
    return Array.from({ length }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
      const past = date < today
      const practice = events.find(e => e.kind === 'practiced' && sameDay(e.date, date))
      return {
        date, past, today: sameDay(date, today), shabbat: sameDay(date, target),
        practiced: Boolean(practice), minutes: practice?.minutes,
        arrived: events.some(e => e.kind === 'arrived' && sameDay(e.date, date)),
        reminder: !past && !sameDay(date, today) && date < target && sample.reminderDays.includes(date.getDay()),
        number: month && (i === 0 || date.getDate() === 1) ? `${monthName.format(date)} ${date.getDate()}` : String(date.getDate()),
        parsha: shabbatot.find(shabbat => sameDay(shabbat.date, date))?.name,
      }
    })
  })
  const nextReminder = $derived(reminders ? days.find(d => d.reminder) : undefined)
  const when = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const label = (date: Date) => sameDay(date, today) ? 'Today' : sameDay(date, dayOf(1)) ? 'Tomorrow' : sameDay(date, dayOf(-1)) ? 'Yesterday' : when.format(date)
  const names = (list: number[]) => list.map(n => aliyahNames[n - 1]).join(' and ')
  const lines = $derived([
    ...events.map(e => ({ date: e.date, kind: e.kind, text: e.kind === 'arrived'
      ? `${names(e.aliyot)} recordings arrived. You can start practicing.`
      : `You practiced ${names(e.aliyot)}${e.minutes ? ` for ${e.minutes} min` : ''}.` })),
    ...(nextReminder ? [{ date: nextReminder.date, kind: 'reminder', text: `Practice reminder at ${reminderTime}.` }] : []),
    { date: target, kind: 'read', text: `You read ${parsha}, ${aliyahNames[aliyot[0] - 1]} to ${aliyahNames[(aliyot.at(-1) ?? 7) - 1]}.` },
  ].sort((a, b) => a.date.getTime() - b.date.getTime()))
</script>

<div class="cal" class:compact>
  {#if show !== 'journal'}
    <ol class="days" class:month aria-label="Days until your reading">
      {#each ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as letter, i (i)}<li class="dow" aria-hidden="true">{letter}</li>{/each}
      {#each days as day (day.date.getTime())}
        <li class:past={day.past} class:today={day.today} class:shabbat={day.shabbat} class:reminder={day.reminder && reminders} class:practiced={day.practiced} class:arrived={day.arrived}>
          <span>{day.number}</span>
          {#if month}
            {#if day.parsha}<small class="parsha">{day.shabbat ? `You read ${day.parsha}` : day.parsha}</small>{/if}
            {#if day.practiced}<small><b class="dot did"></b>{day.minutes} min</small>{/if}
            {#if day.arrived}<small><b class="dot new"></b>New recordings</small>{/if}
            {#if day.reminder && reminders}<small><b class="dot due"></b>Reminder</small>{/if}
          {:else}
            <i aria-hidden="true"></i>
          {/if}
        </li>
      {/each}
    </ol>
  {/if}
  {#if show !== 'days'}
    <ol class="journal">
      {#each lines as line (line.kind + line.date.getTime())}
        <li class={line.kind} class:now={sameDay(line.date, today)}><time datetime={line.date.toISOString().slice(0, 10)}>{label(line.date)}</time><span>{line.text}</span></li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .cal { display: grid; gap: 14px; }
  .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px 4px; margin: 0; padding: 0; list-style: none; }
  .days li { display: grid; justify-items: center; gap: 1px; padding: 3px 0 4px; font-variant-numeric: tabular-nums; }
  .dow { color: var(--faint); font-size: 11px; font-weight: 500; }
  .days span { width: 30px; line-height: 30px; border-radius: 50%; font-size: 15px; text-align: center; color: var(--ink); }
  .days i { width: 5px; height: 5px; border-radius: 50%; }
  .days .past span { color: var(--faint); }
  .days .today span { background: var(--surface-strong); color: var(--ink-strong); font-weight: 600; }
  .reminder i { background: var(--notice); }
  .practiced i { background: var(--accent); }
  .arrived i { box-shadow: inset 0 0 0 1.5px var(--accent); }
  .practiced.arrived i { background: var(--accent); box-shadow: 0 0 0 2px var(--surface), 0 0 0 3.5px var(--accent); }
  .days .shabbat span { background: var(--accent); color: var(--accent-ink); font-weight: 600; }

  /* Desktop: each day is a cell with room for words. */
  .month { gap: 6px; }
  .month .dow { justify-items: start; padding-left: 10px; }
  .month li:not(.dow) { justify-items: start; align-content: start; gap: 4px; min-height: 88px; padding: 6px 6px 8px; border-radius: 10px; background: var(--ground); }
  .month span { width: auto; min-width: 28px; padding: 0 8px; margin-left: -4px; line-height: 28px; border-radius: 14px; font-size: 14px; white-space: nowrap; }
  .month small { display: flex; align-items: baseline; gap: 4px; padding-left: 4px; color: var(--muted); font-size: 11px; line-height: 1.25; }
  .month .parsha { color: var(--ink); font-weight: 500; }
  .month .shabbat { background: var(--accent-tint); box-shadow: inset 0 0 0 1.5px var(--accent); }
  .dot { flex: none; width: 6px; height: 6px; border-radius: 50%; }
  .dot.did { background: var(--accent); }
  .dot.new { box-shadow: inset 0 0 0 1.5px var(--accent); }
  .dot.due { background: var(--notice); }

  .journal { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .journal li { display: grid; grid-template-columns: 84px 1fr; gap: 10px; align-items: baseline; font-size: 14px; line-height: 1.4; color: var(--ink); }
  .journal time { color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .journal .now time { color: var(--accent-strong); font-weight: 600; }
  .journal .reminder, .journal .read { color: var(--muted); }
  .journal .read span { color: var(--ink); }
  .compact .journal li { font-size: 13px; }
</style>
