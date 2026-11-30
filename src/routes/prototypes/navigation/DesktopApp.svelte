<script lang="ts">
  // Prototype D on a desktop: the same three destinations and the same data, arranged for a wide window.
  import UiIcon from '../../../../app/components/UiIcon.svelte'
  import AliyahStrip from './AliyahStrip.svelte'
  import ImmersiveReader from './ImmersiveReader.svelte'
  import ReadingCalendar from './ReadingCalendar.svelte'
  import UniversalSettings from './UniversalSettings.svelte'
  import { aliyahNames, books, capital, clock, holidays, megillot, nextAliyahName, parshaByIndex, relative, sample, studyByReading, upcoming } from './data.ts'
  import type { Parsha } from './data.ts'

  let { tab = $bindable('space'), onwhatsnew }: { tab?: 'space' | 'library' | 'settings'; onwhatsnew?: () => void } = $props()
  const coming = upcoming(new Date(), 10)
  const thisWeek = coming[0]
  // The reading you prepare: the Shabbat after this one until you pick another from the coming weeks.
  let chosen = $state(coming[1].parsha.index)
  let picking = $state(false)
  const target = $derived(coming.find(w => w.parsha.index === chosen) ?? coming[1])
  const preparing = $derived(target.parsha)
  const study = $derived(studyByReading(preparing.index))
  const resume = parshaByIndex(sample.continueReading.parshaIndex)
  const shabbatot = coming.map(w => ({ date: w.date, name: w.parsha.name }))
  const long = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const shortDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const daysAway = (days: number) => days === 0 ? 'today' : days === 1 ? 'tomorrow' : `${days} days away`
  let reading = $state<Parsha | null>(null)
  let gear = $state(false)
  let reminders = $state(true)
  // Library: the five books, then holidays and megillot, with the selection's contents beside the list.
  let shelf = $state<number | 'holidays' | 'megillot'>(0)
  const tabs = [
    { id: 'space', label: 'My Space', icon: 'houseFilled' },
    { id: 'library', label: 'Library', icon: 'bookText' },
    { id: 'settings', label: 'Settings', icon: 'cog' },
  ] as const
  const titles = { space: 'My Space', library: 'Library', settings: 'Settings' }
  function open(parsha: Parsha) { reading = parsha }
  function close() { reading = null; gear = false }
</script>

<div class="d">
  <aside class="rail">
    <p class="mark">Tikkun Reader</p>
    <button type="button" class="search"><UiIcon name="search" /><span>Search</span><kbd>⌘K</kbd></button>
    <nav aria-label="Main">
      {#each tabs as item (item.id)}
        <button type="button" class:active={tab === item.id} aria-current={tab === item.id ? 'page' : undefined} onclick={() => { tab = item.id }}>
          <UiIcon name={item.icon} />{item.label}
        </button>
      {/each}
    </nav>
    <button type="button" class="whats" onclick={onwhatsnew}>What's New</button>
  </aside>

  <main class="canvas">
    {#if tab === 'space'}
      <div class="page">
        <h1>My Space</h1>
        <section class="card hero" aria-label="This week's reading">
          <div class="hero-words">
            <h2 class="lead">{thisWeek.parsha.name} is {relative(thisWeek.daysAway)}.</h2>
            <span>{long.format(thisWeek.date)} · {daysAway(thisWeek.daysAway)}</span>
            <button type="button" class="listen" onclick={() => open(thisWeek.parsha)}><UiIcon name="play" />Listen to {thisWeek.parsha.name}</button>
          </div>
          <div class="hero-reading">
            <strong class="he" dir="rtl">{thisWeek.parsha.hebrew}</strong>
            <AliyahStrip label="Seven aliyot, all recorded" />
          </div>
        </section>
        <div class="cols">
            <section class="block">
              <div class="bhead"><h2>Your reading</h2><button type="button" class="link" onclick={() => { picking = true }}>Change reading</button></div>
              <div class="card">
                <div class="head">
                  <div>
                    <strong class="he" dir="rtl">{preparing.hebrew}</strong>
                    <span>{preparing.name}, {aliyahNames[sample.preparing.aliyot[0] - 1]} to {aliyahNames[(sample.preparing.aliyot.at(-1) ?? 7) - 1]}</span>
                  </div>
                  <p class="count"><strong>{target.daysAway}</strong><span>days to go<br />{capital(relative(target.daysAway))}</span></p>
                </div>
                <AliyahStrip label="Your aliyot, {sample.preparing.practiced.length} of {sample.preparing.aliyot.length} practiced" mine={sample.preparing.aliyot} done={sample.preparing.practiced} />
                <ReadingCalendar target={target.date} parsha={preparing.name} aliyot={sample.preparing.aliyot} {reminders} show="journal" />
                <div class="actions">
                  <button type="button" class="primary" onclick={() => open(preparing)}><UiIcon name="play" />Practice {nextAliyahName}</button>
                  <button type="button" class="secondary" onclick={() => open(preparing)}>Listen to all</button>
                </div>
              </div>
            </section>
            <section class="block">
              <h2>Until you read</h2>
              <div class="card">
                <ReadingCalendar target={target.date} parsha={preparing.name} aliyot={sample.preparing.aliyot} {reminders} {shabbatot} month show="days" />
                <label class="field switch"><span>Practice reminders<small>{sample.preparing.reminder}</small></span><input type="checkbox" bind:checked={reminders} /></label>
              </div>
            </section>
        </div>
        <div class="trio">
              <section class="block">
                <h2>Continue</h2>
                <button type="button" class="card rowcard" onclick={() => open(resume)}>
                  <span><strong>{resume.name}, {aliyahNames[sample.continueReading.aliyah - 1]}</strong><small>{sample.continueReading.position} of {sample.continueReading.length}</small></span>
                  <UiIcon name="play" />
                </button>
              </section>
              <section class="block">
                <div class="bhead"><h2>Bookmarks</h2><button type="button" class="link">View all</button></div>
                <ul class="card list">
                  {#each sample.bookmarks as mark (mark.label)}<li><UiIcon name="bookmarkFilled" /><span><strong>{mark.label}</strong><small>{mark.note}</small></span></li>{/each}
                </ul>
              </section>
            <section class="block">
              <h2>This week</h2>
              <div class="card study">
                <p class="total"><strong>{clock(study.total)}</strong><span>of study since Sunday</span></p>
                <ul class="bars">
                  {#each study.rows as row (row.parsha.index)}
                    <li><span>{row.parsha.name}</span><i style:--share={`${(row.minutes / study.total) * 100}%`}></i><span class="mins">{clock(row.minutes)}</span></li>
                  {/each}
                </ul>
              </div>
            </section>
        </div>
      </div>

    {:else if tab === 'library'}
      <div class="page">
        <h1>Library</h1>
        <div class="shelves">
          <nav class="shelf-list" aria-label="Library sections">
            <h2>Torah</h2>
            {#each books as b, i (b.name)}
              <button type="button" aria-pressed={shelf === i} onclick={() => { shelf = i }}><span>{b.name}</span><span class="he mid" dir="rtl">{b.hebrew}</span></button>
            {/each}
            <h2>More</h2>
            <button type="button" aria-pressed={shelf === 'holidays'} onclick={() => { shelf = 'holidays' }}><span>Holidays</span><span class="he mid" dir="rtl">מועדים</span></button>
            <button type="button" aria-pressed={shelf === 'megillot'} onclick={() => { shelf = 'megillot' }}><span>Megillot</span><span class="he mid" dir="rtl">מגילות</span></button>
          </nav>
          <section class="shelf">
            {#if typeof shelf === 'number'}
              <div class="shelf-head"><h2>{books[shelf].name}</h2><strong class="he" dir="rtl">{books[shelf].hebrew}</strong></div>
              <ul class="grid">
                {#each books[shelf].parshiot as p (p.index)}
                  <li><button type="button" onclick={() => open(p)}>
                    <span><strong>{p.name}</strong>{#if p.recorded}<small class="rec"><UiIcon name="audioLines" />Recorded</small>{/if}</span>
                    <span class="he mid" dir="rtl">{p.hebrew}</span>
                  </button></li>
                {/each}
              </ul>
            {:else if shelf === 'holidays'}
              <div class="shelf-head"><h2>Holidays</h2><strong class="he" dir="rtl">מועדים</strong></div>
              <ul class="grid">
                {#each holidays as [name, he] (name)}<li><button type="button"><span><strong>{name}</strong></span><span class="he mid" dir="rtl">{he}</span></button></li>{/each}
              </ul>
            {:else}
              <div class="shelf-head"><h2>Megillot</h2><strong class="he" dir="rtl">מגילות</strong></div>
              <ul class="grid">
                {#each megillot as [name, he, ready] (name)}
                  <li class:soon={!ready}><button type="button" disabled={!ready}><span><strong>{name}</strong>{#if !ready}<small>Text coming</small>{/if}</span><span class="he mid" dir="rtl">{he}</span></button></li>
                {/each}
              </ul>
            {/if}
          </section>
        </div>
      </div>

    {:else}
      <div class="page settings">
        <h1>Settings</h1>
        <UniversalSettings {onwhatsnew} />
      </div>
    {/if}
  </main>

  {#if picking}
    <button type="button" class="scrim" aria-label="Close" tabindex="-1" onclick={() => { picking = false }}></button>
    <div class="dialog" role="dialog" aria-modal="true" aria-label="Which reading are you preparing?">
      <h2>Which reading are you preparing?</h2>
      <ul class="choices">
        {#each coming as w (w.parsha.index)}
          <li><button type="button" aria-pressed={w.parsha.index === chosen} onclick={() => { chosen = w.parsha.index; picking = false }}>
            <span><strong>{w.parsha.name}</strong><small>{capital(relative(w.daysAway))} · {shortDay.format(w.date)}</small></span>
            <span class="he mid" dir="rtl">{w.parsha.hebrew}</span>
          </button></li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if reading}
    <div class="reading">
      <div class="reading-text">
        <ImmersiveReader desktop title={reading.name} hebrew={reading.hebrew} back={titles[tab]} onclose={close} onsettings={() => { gear = !gear }} />
      </div>
      {#if gear}
        <aside class="panel" aria-label="Reading settings">
          <div class="panel-head"><h2>Reading settings</h2><button type="button" class="icon" aria-label="Close reading settings" onclick={() => { gear = false }}><UiIcon name="x" /></button></div>
          <UniversalSettings scope="reading" />
        </aside>
      {/if}
    </div>
  {/if}
</div>

<style>
  .d { position: absolute; inset: 0; display: grid; grid-template-columns: 216px minmax(0, 1fr); background: var(--ground); color: var(--ink); font-family: var(--ui); font-size: 15px; }
  h1 { margin: 0 0 24px; font: 400 36px/1.1 var(--display); letter-spacing: -0.01em; }
  h2 { margin: 0; font: 400 20px/1.2 var(--display); }
  small { color: var(--muted); font-size: 13px; }
  .he { font: 400 40px/1.2 var(--stam); color: var(--ink-strong); }
  .he.mid { font-size: 24px; line-height: 1.3; }

  .rail { display: flex; flex-direction: column; gap: 4px; padding: 22px 12px 16px; box-shadow: inset -1px 0 0 var(--rule); }
  .mark { margin: 0 10px 18px; font: 400 20px/1.2 var(--display); color: var(--ink-strong); }
  .search { display: flex; align-items: center; gap: 8px; height: 38px; margin-bottom: 12px; padding: 0 10px; border-radius: 10px; background: var(--surface); color: var(--muted); box-shadow: inset 0 0 0 1px var(--rule); }
  .search span { flex: 1; text-align: left; }
  .search :global(.ui-icon) { width: 16px; height: 16px; }
  kbd { padding: 2px 6px; border-radius: 6px; background: var(--surface-strong); font: 500 11px/1.4 var(--ui); }
  .rail nav { display: grid; gap: 2px; }
  .rail nav button { display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 10px; border-radius: 10px; color: var(--muted); font-weight: 500; text-align: left; transition: background-color 120ms ease, color 120ms ease; }
  .rail nav button.active { background: var(--ink-strong); color: var(--paper); }
  .whats { margin-top: auto; padding: 8px 10px; color: var(--accent-strong); text-align: left; }
  @media (hover: hover) and (pointer: fine) {
    .rail nav button:not(.active):hover, .shelf-list button:not([aria-pressed='true']):hover, .grid button:not(:disabled):hover, .choices button:hover { background: var(--hover); }
  }

  .canvas { overflow-y: auto; }
  .page { max-width: 1180px; margin: 0 auto; padding: 36px 40px 56px; }
  .cols { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 28px; align-items: start; margin: 28px 0; }
  .trio { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; align-items: start; }
  .block { display: grid; gap: 10px; align-content: start; }
  .bhead { display: flex; justify-content: space-between; align-items: baseline; }
  .card { display: grid; gap: 16px; width: 100%; padding: 20px; border-radius: 14px; background: var(--surface); color: var(--ink); text-align: left; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .head div { display: grid; gap: 4px; }
  .head span { color: var(--muted); }
  .lead { font: 400 34px/1.15 var(--display); letter-spacing: -0.01em; color: var(--ink-strong); text-wrap: balance; }
  .hero { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 32px; padding: 28px; }
  .hero-words { display: grid; justify-items: start; gap: 6px; }
  .hero-words span { color: var(--muted); }
  .hero-words .listen { margin-top: 16px; }
  .hero-reading { display: grid; gap: 14px; }
  .hero .he { justify-self: end; font-size: 60px; line-height: 1.1; }
  .listen { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 56px; padding: 0 32px; border-radius: 14px; background: var(--accent); color: var(--accent-ink); font-size: 17px; font-weight: 600; transition: transform 140ms var(--ease-out); }
  .listen:active, .primary:active, .secondary:active { transform: scale(0.97); }
  .listen :global(.ui-icon) { width: 22px; height: 22px; }
  .count { display: flex; align-items: center; gap: 10px; margin: 0; }
  .count strong { font: 400 44px/1 var(--display); color: var(--ink-strong); font-variant-numeric: tabular-nums; }
  .count span { font-size: 13px; line-height: 1.35; }
  .actions { display: flex; gap: 8px; }
  .primary, .secondary { display: inline-flex; justify-content: center; align-items: center; gap: 6px; min-height: 42px; padding: 0 18px; border-radius: 12px; font-weight: 600; transition: transform 140ms var(--ease-out); }
  .primary { background: var(--ink-strong); color: var(--paper); }
  .secondary { background: var(--surface-strong); color: var(--ink); }
  .primary :global(.ui-icon) { width: 18px; height: 18px; }
  .link { color: var(--accent-strong); font-size: 14px; }
  .rowcard { grid-template-columns: 1fr auto; align-items: center; }
  .rowcard span, .list li > span { display: grid; gap: 1px; }
  .rowcard :global(.ui-icon) { width: 20px; height: 20px; color: var(--accent); }
  .list { gap: 0; padding: 0; margin: 0; list-style: none; }
  .list li { display: grid; grid-template-columns: 18px 1fr; align-items: center; gap: 12px; min-height: 54px; padding: 0 16px; }
  .list li + li { box-shadow: inset 0 1px 0 var(--rule); }
  .list :global(.ui-icon) { width: 16px; height: 16px; color: var(--faint); }
  .field { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; padding-top: 14px; box-shadow: inset 0 1px 0 var(--rule); }
  .field span { display: grid; gap: 1px; }
  .switch input { appearance: none; position: relative; width: 44px; height: 26px; margin: 0; border-radius: 13px; background: var(--rule-strong); transition: background-color 160ms ease; cursor: pointer; }
  .switch input::after { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px #0003; transition: transform 200ms var(--ease-out); }
  .switch input:checked { background: var(--ink-strong); }
  .switch input:checked::after { transform: translateX(18px); }
  .study { gap: 12px; }
  .total { display: flex; align-items: baseline; gap: 8px; margin: 0; }
  .total strong { font: 400 30px/1 var(--display); color: var(--ink-strong); }
  .bars { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .bars li { display: grid; grid-template-columns: 110px 1fr auto; align-items: center; gap: 12px; font-size: 14px; }
  .bars i { display: block; height: 8px; border-radius: 4px; background: var(--rule); overflow: hidden; }
  .bars i::after { content: ''; display: block; width: var(--share); height: 100%; border-radius: 4px; background: var(--accent); }
  .bars .mins { color: var(--muted); font-variant-numeric: tabular-nums; }

  .shelves { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 28px; align-items: start; }
  .shelf-list { display: grid; gap: 2px; }
  .shelf-list h2 { margin: 0 12px 6px; font: 500 12px/1.4 var(--ui); letter-spacing: 0.06em; text-transform: uppercase; color: var(--faint); }
  .shelf-list h2:not(:first-child) { margin-top: 22px; }
  .shelf-list button { display: flex; justify-content: space-between; align-items: center; min-height: 52px; padding: 0 12px; border-radius: 12px; color: var(--ink); font-weight: 500; transition: background-color 120ms ease; }
  .shelf-list [aria-pressed='true'] { background: var(--surface); box-shadow: inset 0 0 0 1px var(--rule); }
  .shelf-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px; }
  .shelf-head h2 { font-size: 26px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
  .grid button { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 8px 16px; border-radius: 12px; background: var(--surface); color: var(--ink); text-align: left; transition: background-color 120ms ease; }
  .grid button > span:first-child { display: grid; gap: 2px; }
  .grid button:disabled { cursor: default; }
  .soon strong, .soon .he { color: var(--faint); }
  .rec { display: inline-flex; align-items: center; gap: 4px; color: var(--accent-strong); font-size: 12px; }
  .rec :global(.ui-icon) { width: 14px; height: 14px; color: var(--accent); }

  /* Settings fill the width in two columns; each group stays whole. */
  .settings :global(.us) { display: block; columns: 2; column-gap: 32px; }
  .settings :global(.us > section) { break-inside: avoid; margin-bottom: 28px; }

  .scrim { position: absolute; inset: 0; z-index: 30; background: #0006; animation: fade 160ms ease-out; }
  .dialog { position: absolute; top: 50%; left: 50%; z-index: 31; display: grid; gap: 14px; width: min(460px, calc(100% - 48px)); max-height: 80%; overflow-y: auto; padding: 22px; border-radius: 18px; background: var(--ground); box-shadow: 0 24px 60px -20px #0009, 0 0 0 1px var(--rule); transform: translate(-50%, -50%); animation: appear 200ms var(--ease-out); }
  .choices { display: grid; gap: 2px; margin: 0; padding: 6px; border-radius: 14px; background: var(--surface); list-style: none; }
  .choices button { display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 56px; padding: 6px 12px; border-radius: 10px; color: var(--ink); text-align: left; }
  .choices button > span:first-child { display: grid; gap: 1px; }
  .choices [aria-pressed='true'] { box-shadow: inset 0 0 0 1.5px var(--accent); }
  .choices [aria-pressed='true'] strong { color: var(--accent-strong); }

  /* The reader takes the whole window; settings open beside the text. */
  .reading { position: absolute; inset: 0; z-index: 20; display: flex; background: var(--paper); }
  .reading-text { position: relative; flex: 1; min-width: 0; container: app / inline-size; }
  .panel { flex: none; width: 380px; overflow-y: auto; padding: 18px 18px 28px; background: var(--ground); box-shadow: inset 1px 0 0 var(--rule); animation: slide 240ms var(--ease-out); }
  .panel-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
  .icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; color: var(--muted); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes appear { from { opacity: 0; transform: translate(-50%, -50%) scale(0.97); } }
  @keyframes slide { from { opacity: 0; transform: translateX(16px); } }
  @media (prefers-reduced-motion: reduce) { .dialog, .panel { animation: fade 160ms ease-out; } }

  @container app (max-width: 1040px) {
    .cols, .trio, .hero { grid-template-columns: minmax(0, 1fr); }
  }
</style>
