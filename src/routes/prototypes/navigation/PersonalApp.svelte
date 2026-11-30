<script lang="ts">
  import UiIcon from '../../../../app/components/UiIcon.svelte'
  import AliyahStrip from './AliyahStrip.svelte'
  import FloatingPill from './FloatingPill.svelte'
  import ImmersiveReader from './ImmersiveReader.svelte'
  import ReadingCalendar from './ReadingCalendar.svelte'
  import UniversalSettings from './UniversalSettings.svelte'
  import { aliyahNames, books, capital, clock, holidays, megillot, nextAliyahName as nextAliyah, parshaByIndex as byIndex, relative, sample, studyByReading, upcoming } from './data.ts'
  import type { Book, Parsha } from './data.ts'

  let { tab = $bindable('space'), onwhatsnew }: { tab?: 'space' | 'library' | 'settings'; onwhatsnew?: () => void } = $props()
  const week = upcoming()
  // The reading you prepare: the Shabbat after this one until you pick another from the coming weeks.
  const coming = upcoming(new Date(), 10)
  let chosen = $state(coming[1].parsha.index)
  let picking = $state(false)
  const target = $derived(coming.find(w => w.parsha.index === chosen) ?? coming[1])
  const preparing = $derived(target.parsha)
  const study = $derived(studyByReading(preparing.index))
  const resume = byIndex(sample.continueReading.parshaIndex)
  const long = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const shortDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  let reading = $state<Parsha | null>(null)
  let detail = $state(false)
  let gear = $state(false)
  let book = $state<Book | null>(null)
  let reminders = $state(true)
  const tabs = [
    { id: 'space', label: 'My Space', icon: 'houseFilled' },
    { id: 'library', label: 'Library', icon: 'bookText' },
    { id: 'settings', label: 'Settings', icon: 'cog' },
  ] as const
  const titles = { space: 'My Space', library: 'Library', settings: 'Settings' }
  const isTab = (id: string): id is typeof tab => id in titles
  function open(p: Parsha) { reading = p }
  function go(next: string) { if (isTab(next)) { tab = next; detail = false; book = null } }
</script>

<div class="u">
  <main class="canvas" class:detail>
    {#if tab === 'space' && !detail}
      <h1>My Space</h1>
      <section class="block">
        <div class="card hero">
          <div class="head">
            <div>
              <h2 class="lead">{week[0].parsha.name} is {relative(week[0].daysAway)}.</h2>
              <span>{shortDay.format(week[0].date)} · {week[0].daysAway === 0 ? 'today' : week[0].daysAway === 1 ? 'tomorrow' : `${week[0].daysAway} days away`}</span>
            </div>
            <strong class="he" dir="rtl">{week[0].parsha.hebrew}</strong>
          </div>
          <AliyahStrip label="Seven aliyot, all recorded" />
          <button type="button" class="listen" onclick={() => open(week[0].parsha)}><UiIcon name="play" />Listen to {week[0].parsha.name}</button>
        </div>
      </section>
      <section class="block">
        <h2>Your reading</h2>
        <div class="card">
          <button type="button" class="head tap wide" onclick={() => { detail = true }}>
            <div>
              <strong class="he" dir="rtl">{preparing.hebrew}</strong>
              <span>{preparing.name}, {aliyahNames[sample.preparing.aliyot[0] - 1]} to {aliyahNames[(sample.preparing.aliyot.at(-1) ?? 7) - 1]}</span>
              <span>{capital(relative(target.daysAway))} · <strong class="plain">{target.daysAway} days</strong> to go</span>
            </div>
            <UiIcon name="chevronLeft" />
          </button>
          <AliyahStrip label="Your aliyot, {sample.preparing.practiced.length} of {sample.preparing.aliyot.length} practiced" mine={sample.preparing.aliyot} done={sample.preparing.practiced} />
          <ReadingCalendar target={target.date} parsha={preparing.name} aliyot={sample.preparing.aliyot} {reminders} compact />
          <div class="actions">
            <button type="button" class="primary" onclick={() => open(preparing)}><UiIcon name="play" />Practice {nextAliyah}</button>
            <button type="button" class="secondary" onclick={() => open(preparing)}>Listen to all</button>
          </div>
        </div>
      </section>
      <section class="block">
        <h2>This week</h2>
        <div class="card study">
          <p class="total"><strong>{clock(study.total)}</strong><span>of study since Sunday</span></p>
          <ul class="bars">
            {#each study.rows as row (row.parsha.index)}
              <li><span class="name">{row.parsha.name}</span><i style:--share={`${(row.minutes / study.total) * 100}%`}></i><span class="mins">{clock(row.minutes)}</span></li>
            {/each}
          </ul>
        </div>
      </section>
      <section class="block">
        <h2>Continue</h2>
        <button type="button" class="card tap rowcard" onclick={() => open(resume)}>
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

    {:else if tab === 'space'}
      <button type="button" class="back" onclick={() => { detail = false }}><UiIcon name="chevronLeft" />My Space</button>
      <div class="detail-head">
        <strong class="he big" dir="rtl">{preparing.hebrew}</strong>
        <h1>{preparing.name}</h1>
        <p class="sub">{long.format(target.date)} · <strong>{target.daysAway} days</strong> to go</p>
        <button type="button" class="link change" onclick={() => { picking = true }}>Change reading</button>
      </div>
      <section class="block">
        <h2>Your aliyot</h2>
        <div class="card">
          <AliyahStrip label="Your aliyot, tap to change" mine={sample.preparing.aliyot} done={sample.preparing.practiced} />
          <p class="meta">{aliyahNames[3]} to {aliyahNames[6]} · {sample.preparing.practiced.length} practiced · tap a box to change</p>
          <div class="actions">
            <button type="button" class="primary" onclick={() => open(preparing)}><UiIcon name="play" />Practice {nextAliyah}</button>
            <button type="button" class="secondary" onclick={() => open(preparing)}>Listen to all</button>
          </div>
        </div>
      </section>
      <section class="block">
        <h2>Until you read</h2>
        <div class="card">
          <ReadingCalendar target={target.date} parsha={preparing.name} aliyot={sample.preparing.aliyot} {reminders} />
          <label class="field switch"><span>Practice reminders<small>{sample.preparing.reminder}</small></span><input type="checkbox" bind:checked={reminders} /></label>
        </div>
      </section>

    {:else if tab === 'library' && !book}
      <h1>Library</h1>
      <section class="block">
        <h2>Torah</h2>
        <ul class="card list books">
          {#each books as b (b.name)}
            <li><button type="button" onclick={() => { book = b }}>
              <span class="he mid" dir="rtl">{b.hebrew}</span>
              <span><strong>{b.name}</strong><small>{b.parshiot.length} parshiot · {b.parshiot.filter(p => p.recorded).length} recorded</small></span>
              <UiIcon name="chevronLeft" />
            </button></li>
          {/each}
        </ul>
      </section>
      <section class="block">
        <h2>Holidays</h2>
        <ul class="card list books">
          {#each holidays as [name, he] (name)}<li><button type="button"><span class="he mid" dir="rtl">{he}</span><span><strong>{name}</strong></span><UiIcon name="chevronLeft" /></button></li>{/each}
        </ul>
      </section>
      <section class="block">
        <h2>Megillot</h2>
        <ul class="card list books">
          {#each megillot as [name, he, ready] (name)}
            <li class:soon={!ready}><button type="button" disabled={!ready} aria-disabled={!ready}><span class="he mid" dir="rtl">{he}</span><span><strong>{name}</strong>{#if !ready}<small>Text coming</small>{/if}</span>{#if ready}<UiIcon name="chevronLeft" />{/if}</button></li>
          {/each}
        </ul>
      </section>

    {:else if tab === 'library' && book}
      <button type="button" class="back" onclick={() => { book = null }}><UiIcon name="chevronLeft" />Library</button>
      <div class="detail-head">
        <strong class="he big" dir="rtl">{book.hebrew}</strong>
        <h1>{book.name}</h1>
      </div>
      <ul class="card list books">
        {#each book.parshiot as p (p.index)}
          <li><button type="button" onclick={() => open(p)}>
            <span class="he mid" dir="rtl">{p.hebrew}</span>
            <span><strong>{p.name}</strong>{#if p.recorded}<small class="rec"><UiIcon name="audioLines" />Recorded</small>{/if}</span>
            <UiIcon name="chevronLeft" />
          </button></li>
        {/each}
      </ul>

    {:else}
      <h1>Settings</h1>
      <UniversalSettings {onwhatsnew} />
    {/if}
  </main>

  <FloatingPill {tabs} active={tab} onselect={go} />

  {#if picking}
    <button type="button" class="scrim" aria-label="Close" tabindex="-1" onclick={() => { picking = false }}></button>
    <div class="gear picker" role="dialog" aria-modal="true" aria-label="Which reading are you preparing?">
      <div class="grab" aria-hidden="true"></div>
      <h2>Which reading are you preparing?</h2>
      <ul class="card list books">
        {#each coming as w (w.parsha.index)}
          <li><button type="button" aria-pressed={w.parsha.index === chosen} onclick={() => { chosen = w.parsha.index; picking = false }}>
            <span class="he mid" dir="rtl">{w.parsha.hebrew}</span>
            <span><strong>{w.parsha.name}</strong><small>{capital(relative(w.daysAway))} · {shortDay.format(w.date)}</small></span>
            {#if w.parsha.index === chosen}<UiIcon name="check" />{/if}
          </button></li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if reading}
    <ImmersiveReader title={reading.name} hebrew={reading.hebrew} back={detail ? preparing.name : book ? book.name : titles[tab]} onclose={() => { reading = null; gear = false }} onsettings={() => { gear = true }} />
    {#if gear}
      <button type="button" class="scrim" aria-label="Close reading settings" tabindex="-1" onclick={() => { gear = false }}></button>
      <div class="gear" role="dialog" aria-modal="true" aria-label="Reading settings">
        <div class="grab" aria-hidden="true"></div>
        <UniversalSettings scope="reading" />
      </div>
    {/if}
  {/if}
</div>

<style>
  .u { position: absolute; inset: 0; background: var(--ground); color: var(--ink); font-family: var(--ui); }
  .canvas { position: absolute; inset: 0; overflow-y: auto; padding: 20px 16px calc(96px + var(--safe-bottom, 0px)); }
  .study { gap: 12px; }
  .total { display: flex; align-items: baseline; gap: 8px; margin: 0; }
  .total strong { font: 400 28px/1 var(--display); color: var(--ink-strong); }
  .bars { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .bars li { display: grid; grid-template-columns: 96px 1fr auto; align-items: center; gap: 10px; font-size: 14px; }
  .bars i { display: block; height: 8px; border-radius: 4px; background: var(--rule); overflow: hidden; }
  .bars i::after { content: ''; display: block; width: var(--share); height: 100%; border-radius: 4px; background: var(--accent); }
  .bars .mins { color: var(--muted); font-variant-numeric: tabular-nums; }
  .change { margin-top: 6px; }
  .picker h2 { margin: 0 2px 12px; }
  .picker .books button[aria-pressed='true'] strong { color: var(--accent-strong); }
  .picker .books button > :global(.ui-icon) { transform: none; color: var(--accent); }
  h1 { margin: 6px 0 20px; font: 400 32px/1.1 var(--display); letter-spacing: -0.01em; }
  h2 { margin: 0 2px; font: 400 20px/1.2 var(--display); }
  .block { display: grid; gap: 10px; margin-bottom: 24px; }
  .bhead { display: flex; justify-content: space-between; align-items: baseline; }
  .card { display: grid; gap: 14px; width: 100%; padding: 16px; border-radius: 14px; background: var(--surface); color: var(--ink); text-align: left; }
  .tap { transition: transform 140ms var(--ease-out); }
  .tap:active { transform: scale(0.985); }
  .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .head div { display: grid; gap: 2px; }
  .head.wide { width: 100%; padding: 0; color: inherit; text-align: left; }
  .head .plain { color: var(--ink); font-weight: 600; }
  .hero { gap: 16px; }
  .hero .head { align-items: flex-start; }
  .hero .head div { gap: 4px; }
  .lead { margin: 0; font: 400 24px/1.15 var(--display); letter-spacing: -0.01em; color: var(--ink-strong); text-wrap: balance; }
  .hero .head span { white-space: nowrap; }
  .hero .he { flex: none; font-size: 38px; line-height: 1.15; }
  .listen { display: flex; justify-content: center; align-items: center; gap: 8px; width: 100%; min-height: 52px; padding: 0 18px; border-radius: 14px; background: var(--accent); color: var(--accent-ink); font-size: 17px; font-weight: 600; transition: transform 140ms var(--ease-out), background-color 160ms ease; }
  .listen:active { transform: scale(0.97); }
  .listen :global(.ui-icon) { width: 22px; height: 22px; }
  .head > :global(.ui-icon) { width: 18px; height: 18px; color: var(--faint); transform: scaleX(-1); }
  .he { font: 400 34px/1.4 var(--stam); color: var(--ink-strong); }
  .he.big { font-size: 56px; line-height: 1.25; }
  .he.mid { font-size: 26px; line-height: 1.3; min-width: 92px; }
  .head span, .meta, small, .sub { color: var(--muted); font-size: 14px; }
  .meta { display: flex; align-items: center; gap: 10px; margin: 0; }
  .primary, .secondary { display: inline-flex; justify-content: center; align-items: center; gap: 6px; min-height: 42px; padding: 0 16px; border-radius: 12px; font-size: 15px; font-weight: 600; white-space: nowrap; transition: transform 140ms var(--ease-out); }
  .primary { background: var(--ink-strong); color: var(--paper); }
  .secondary { background: var(--surface-strong); color: var(--ink); }
  .primary:active, .secondary:active { transform: scale(0.96); }
  .primary :global(.ui-icon) { width: 18px; height: 18px; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .rowcard { grid-template-columns: 1fr auto; align-items: center; }
  .rowcard span, .list li > span { display: grid; gap: 1px; }
  .rowcard :global(.ui-icon) { width: 20px; height: 20px; color: var(--accent); }
  .link { color: var(--accent-strong); font-size: 14px; }
  .list { gap: 0; padding: 0; margin: 0; list-style: none; }
  .list li { display: grid; grid-template-columns: 20px 1fr; align-items: center; gap: 12px; min-height: 56px; padding: 0 16px; }
  .list li + li { box-shadow: inset 0 1px 0 var(--rule); }
  .list :global(.ui-icon) { width: 18px; height: 18px; color: var(--faint); }
  .books li { display: block; padding: 0; }
  .books button { display: grid; grid-template-columns: auto 1fr 16px; align-items: center; gap: 14px; width: 100%; min-height: 60px; padding: 8px 16px; color: var(--ink); text-align: left; transition: background-color 120ms ease; }
  .books button > span:not(.he) { display: grid; gap: 2px; }
  .books button:active { background: var(--hover); }
  .books button > :global(.ui-icon) { transform: scaleX(-1); }
  .soon button { cursor: default; }
  .soon .he, .soon strong { color: var(--faint); }
  .rec { display: inline-flex; align-items: center; gap: 4px; color: var(--accent-strong); font-size: 12px; }
  .rec :global(.ui-icon) { width: 14px; height: 14px; color: var(--accent); }
  .back { display: inline-flex; align-items: center; gap: 2px; min-height: 40px; margin-left: -6px; padding: 0 8px 0 2px; color: var(--accent-strong); font-size: 15px; }
  .back :global(.ui-icon) { width: 18px; height: 18px; }
  .detail-head { display: grid; justify-items: start; margin: 4px 0 20px; }
  .detail-head h1 { margin: 0 0 4px; }
  .sub { margin: 0; font-size: 15px; }
  .sub strong { color: var(--ink); }

  .field { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; }
  .field span { display: grid; gap: 1px; font-size: 15px; }
  .switch input { appearance: none; position: relative; width: 44px; height: 26px; margin: 0; border-radius: 13px; background: var(--rule-strong); transition: background-color 160ms ease; cursor: pointer; }
  .switch input::after { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px #0003; transition: transform 200ms var(--ease-out); }
  .switch input:checked { background: var(--ink-strong); }
  .switch input:checked::after { transform: translateX(18px); }

  .scrim { position: absolute; inset: 0; z-index: 30; background: #0005; animation: fade 160ms ease-out; }
  .gear { position: absolute; left: 0; right: 0; bottom: 0; z-index: 31; max-height: 78%; overflow-y: auto; padding: 8px 16px max(24px, env(safe-area-inset-bottom)); border-radius: 20px 20px 0 0; background: var(--ground); box-shadow: 0 -12px 40px -16px #0006; animation: rise 300ms var(--ease-drawer); }
  .grab { width: 36px; height: 5px; margin: 0 auto 14px; border-radius: 3px; background: var(--rule-strong); }
  @keyframes rise { from { transform: translateY(100%); } }
  @keyframes fade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .gear { animation: fade 160ms ease-out; } }
</style>
