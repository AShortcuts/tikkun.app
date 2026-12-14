<script lang="ts">
  import '../../css/reader-settings.css'
  import { onMount, untrack } from 'svelte'
  import { toISODateString } from '../calendar-model/utils.ts'
  import type { CalendarSelection } from '../components/mobile-calendar.ts'
  import ReadingFirst from './ReadingFirst.svelte'
  // My Space, Library and Settings behind the preview switch. The reader stays as it is underneath;
  // choosing a reading here closes these screens and opens it there.
  import { isParshaAudioRecording } from '../audio/types.ts'
  import UiIcon from '../components/UiIcon.svelte'
  import type { ParshaPickerEntry } from '../components/parsha-picker-model.ts'
  import { loadMyReading, saveMyReading, type MyReading } from '../practice/my-reading.ts'
  import { loadPracticeLog, studyTotals, unmarkPracticed, updatePracticeLog, type PracticeLog } from '../practice/practice-log.ts'
  import { loadRecordingArrivals, type RecordingArrival } from '../practice/recording-arrivals.ts'
  import { checkpointFromBookmark, type ReaderBookmark } from '../reader/bookmarks.ts'
  import { loadLastReading, type LastReading } from '../reading/last-reading.ts'
  import { RELEASE_LABEL } from '../updates/release-version.ts'
  import FloatingPill from './FloatingPill.svelte'
  import { practicedAliyot, readingCalendar, readingJournal, relativeDay, upcomingReadings, weekStartDay, type HomeAliyah, type HomeAliyahIndex, type HomeReading } from './home-model.ts'
  import type { HomeShellHost, HomeTab } from './home-shell.ts'

  let { host }: { host: HomeShellHost } = $props()

  const tabs = [
    { id: 'space', label: 'My Space', icon: 'houseFilled' },
    { id: 'library', label: 'Library', icon: 'bookText' },
    { id: 'settings', label: 'Settings', icon: 'cog' },
  ] as const
  const bookNames = [['Bereshit', 'בראשית'], ['Shemot', 'שמות'], ['Vayikra', 'ויקרא'], ['Bamidbar', 'במדבר'], ['Devarim', 'דברים']]
  // Megillot whose text is not in the app yet.
  const megillotToCome = [['Shir HaShirim', 'שיר השירים'], ['Ruth', 'רות'], ['Eicha', 'איכה'], ['Kohelet', 'קהלת']]
  const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

  let shown = $state(false)
  let tab = $state<HomeTab>('space')
  let today = $state(new Date())
  let readings = $state<HomeReading[]>([])
  let log = $state<PracticeLog>({ entries: [] })
  let arrivals = $state<RecordingArrival[]>([])
  let myReading = $state<MyReading | null>(null)
  let lastReading = $state<LastReading | null>(null)
  let bookmarks = $state<readonly ReaderBookmark[]>([])
  let compact = $state(untrack(() => host.viewport.isCompact()))
  onMount(() => host.viewport.onChange(mode => { compact = mode === 'compact' }))
  let schedule = $state.raw<ReturnType<HomeShellHost['schedule']>>()
  let selection = $state<CalendarSelection & { serviceId?: string }>({
    civil: toISODateString(new Date()), month: false,
  })
  const library = $derived({
    books: schedule?.model.parshaBooks ?? [],
    holidays: schedule?.model.holidayColumns.flat() ?? [],
    megillot: schedule?.model.megillot ?? [],
  })
  let recordedSlugs = $state(new Set<string>())
  let picking = $state(false)
  let allBookmarks = $state(false)
  let book = $state<number | null>(null)
  let notice = $state('')

  const next = $derived(readings[0])
  const mine = $derived(readings.find(reading => reading.runId === myReading?.runId))
  const myAliyot = $derived<HomeAliyahIndex[]>(mine ? myReading?.aliyot ?? [] : [])
  const practiced = $derived(mine ? practicedAliyot(mine, log) : [])
  const journal = $derived(mine ? readingJournal(mine, myAliyot, log, arrivals, today) : [])
  const calendar = $derived(mine ? readingCalendar(mine, journal, today) : [])
  const study = $derived(studyTotals(log, weekStartDay(today)).filter(total => total.seconds >= 60))
  const studySeconds = $derived(study.reduce((sum, total) => sum + total.seconds, 0))
  // The first of your aliyot not yet practiced, or of the whole reading until you choose.
  const nextToPractice = $derived.by(() => {
    if (!mine) return undefined
    const candidates = myAliyot.length ? mine.aliyot.filter(aliyah => myAliyot.includes(aliyah.index)) : mine.aliyot
    return candidates.find(aliyah => !practiced.includes(aliyah.index)) ?? candidates[0]
  })

  function attempt<T>(what: string, read: () => T, fallback: T): T {
    try {
      return read()
    } catch (error) {
      console.error(what, error)
      notice = 'Some of your saved information could not be read in this browser.'
      return fallback
    }
  }

  function refresh() {
    notice = ''
    const previous = toISODateString(today)
    today = new Date()
    const civil = toISODateString(today)
    if (previous !== civil) selection = { civil, month: false }
    schedule = host.schedule()
    const recordings = host.recordings()
    readings = upcomingReadings(schedule.model.upcoming, recordings, host.narratorId(), today)
    log = attempt('Could not read the practice log', () => loadPracticeLog(host.storage), { entries: [] })
    arrivals = attempt('Could not read recording arrivals', () => loadRecordingArrivals(host.storage), [])
    myReading = attempt('Could not read your reading', () => loadMyReading(host.storage), null)
    lastReading = loadLastReading(host.storage)
    bookmarks = [...host.bookmarks()].sort((a, b) => b.createdAt - a.createdAt)
    recordedSlugs = new Set(recordings.flatMap(recording => isParshaAudioRecording(recording) && recording.status === 'available' ? [recording.parshaSlug] : []))
  }

  function chooseRegion() {
    if (!schedule) return
    host.setIsrael(!schedule.israel)
    refresh()
  }

  export function open(openTab: HomeTab = 'space') {
    refresh()
    tab = openTab
    book = null
    picking = false
    shown = true
  }
  export function close() { shown = false }
  export function isOpen() { return shown }

  function go(hash: string) {
    close()
    host.navigate(hash)
  }

  function chooseReading(reading: HomeReading) {
    saveReading({ runId: reading.runId, aliyot: [] })
    picking = false
  }

  function toggleAliyah(index: HomeAliyahIndex) {
    if (!mine) return
    const aliyot = myAliyot.includes(index) ? myAliyot.filter(aliyah => aliyah !== index) : [...myAliyot, index]
    saveReading({ runId: mine.runId, aliyot })
  }

  function saveReading(reading: MyReading) {
    try {
      saveMyReading(host.storage, reading)
      myReading = reading
    } catch (error) {
      console.error('Could not save your reading', error)
      notice = 'Your reading could not be saved in this browser.'
    }
  }

  function removePracticedMark(aliyah: HomeAliyah) {
    if (!mine) return
    const target = { reading: mine.english, aliyah: aliyah.index, ref: aliyah.ref }
    try {
      updatePracticeLog(host.storage, current => unmarkPracticed(current, target))
      log = loadPracticeLog(host.storage)
    } catch (error) {
      console.error('Could not remove the practiced mark', error)
      notice = 'The practiced mark could not be removed in this browser.'
    }
  }

  function resume(reading: LastReading) {
    close()
    if (reading.audio?.tokenKey) {
      host.openCheckpoint({ id: 'last-reading', kind: 'cue', source: 'playback', label: reading.parshaName, hash: reading.hash, audioId: reading.audio.id, tokenKey: reading.audio.tokenKey, timeStart: reading.audio.time })
    } else host.navigate(reading.hash)
  }

  function openBookmark(bookmark: ReaderBookmark) {
    close()
    host.openCheckpoint(checkpointFromBookmark(bookmark))
  }

  const minutes = (seconds: number) => {
    const total = Math.round(seconds / 60)
    return total >= 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${total} min`
  }
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
  const away = (days: number) => days === 0 ? 'today' : days === 1 ? 'tomorrow' : `${days} days away`
  const names = (reading: HomeReading, indexes: HomeAliyahIndex[]) =>
    reading.aliyot.filter(aliyah => indexes.includes(aliyah.index)).map(aliyah => aliyah.label).join(', ')
  function dayLabel(day: string) {
    const [year, month, date] = day.split('-').map(Number)
    const offset = Math.round((new Date(year, month - 1, date).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000)
    return offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : offset === -1 ? 'Yesterday' : shortDate.format(new Date(year, month - 1, date))
  }
  const slugOf = (entry: ParshaPickerEntry) => entry.href.split('/').pop() ?? ''
</script>

{#snippet strip(reading: HomeReading, chosen: HomeAliyahIndex[], done: HomeAliyahIndex[], choose: boolean)}
  <ol class="strip" aria-label="Aliyot">
    {#each reading.aliyot as aliyah (aliyah.index)}
      <li>
        {#if choose}
          <button type="button" class:mine={chosen.includes(aliyah.index)} class:done={done.includes(aliyah.index)} aria-pressed={chosen.includes(aliyah.index)}
            aria-label={`${aliyah.label}${done.includes(aliyah.index) ? ', practiced' : ''}`} onclick={() => toggleAliyah(aliyah.index)}>{aliyah.index === 'Maftir' ? 'M' : aliyah.index}</button>
        {:else}
          <span class:mine={Boolean(aliyah.recordingId)} title={aliyah.recordingId ? `${aliyah.label}, recorded` : aliyah.label}>{aliyah.index === 'Maftir' ? 'M' : aliyah.index}</span>
        {/if}
      </li>
    {/each}
  </ol>
{/snippet}

{#snippet entryRow(entry: ParshaPickerEntry, recorded: boolean)}
  <li><button type="button" onclick={() => go(entry.href)}>
    <span class="he mid" dir="rtl">{entry.label}</span>
    <span><strong>{entry.englishLabel}</strong>{#if recorded}<small class="rec"><UiIcon name="audioLines" />Recorded</small>{/if}</span>
    <UiIcon name="chevronLeft" />
  </button></li>
{/snippet}

{#if shown}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="home" class:reading-first={compact && tab === 'space'} data-target-id="home-shell" onkeydown={event => event.stopPropagation()}>
    <main class="canvas">
      {#if notice}<p class="notice" role="status">{notice}</p>{/if}
      {#if tab === 'space'}
        {#if compact && schedule}
          <ReadingFirst calendar={schedule.model.readByDate} bind:selection israel={schedule.israel} {chooseRegion} {go} />
        {:else}
          <h1>My Space</h1>
        {/if}
        {#if !compact && next}
          <section class="block">
            <div class="card hero">
              <div class="head">
                <div>
                  <h2 class="lead">{next.english} is {relativeDay(next)}.</h2>
                  <span>{shortDate.format(next.date)} · {away(next.daysAway)}</span>
                </div>
                <strong class="he" dir="rtl">{next.hebrew}</strong>
              </div>
              {@render strip(next, [], [], false)}
              <button type="button" class="listen" onclick={() => go(next.hash)}>
                <UiIcon name="play" />{next.aliyot.some(aliyah => aliyah.recordingId) ? 'Listen to' : 'Read'} {next.english}
              </button>
            </div>
          </section>
        {/if}

        <section class="block">
          <div class="bhead"><h2>Your reading</h2>{#if mine}<button type="button" class="link" onclick={() => { picking = true }}>Change</button>{/if}</div>
          {#if mine}
            <div class="card">
              <div class="head">
                <div>
                  <strong class="he" dir="rtl">{mine.hebrew}</strong>
                  <span>{mine.english}{#if myAliyot.length}{' · ' + names(mine, myAliyot)}{/if}</span>
                  <span>{capital(relativeDay(mine))} · <strong class="plain">{mine.daysAway} {mine.daysAway === 1 ? 'day' : 'days'}</strong> to go</span>
                </div>
              </div>
              {@render strip(mine, myAliyot, practiced, true)}
              <p class="hint">{myAliyot.length ? 'Tap an aliyah to add or remove it.' : 'Tap the aliyot you read.'}</p>
              {#if practiced.length}
                <ul class="marks" aria-label="Practiced aliyot">
                  {#each mine.aliyot.filter(aliyah => practiced.includes(aliyah.index)) as aliyah (aliyah.index)}
                    <li>{aliyah.label} practiced<button type="button" aria-label={`Remove the practiced mark from ${aliyah.label}`} onclick={() => removePracticedMark(aliyah)}><UiIcon name="x" /></button></li>
                  {/each}
                </ul>
              {/if}
              <ol class="days" aria-label="Days until your reading">
                {#each ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as letter, i (i)}<li class="dow" aria-hidden="true">{letter}</li>{/each}
                {#each calendar as day (day.date.getTime())}
                  <li class:past={day.past} class:today={day.today} class:reading={day.reading} class:practiced={day.practiced} class:arrived={day.arrived}><span>{day.date.getDate()}</span><i aria-hidden="true"></i></li>
                {/each}
              </ol>
              <ol class="journal">
                {#each journal as line (line.day + line.kind)}
                  <li class={line.kind} class:now={dayLabel(line.day) === 'Today'}>
                    <time datetime={line.day}>{dayLabel(line.day)}</time>
                    <span>
                      {#if line.kind === 'arrived'}{names(mine, line.aliyot)}: {line.aliyot.length === 1 ? 'the recording' : 'recordings'} arrived. You can start practicing.
                      {:else if line.kind === 'practiced'}You practiced {names(mine, line.aliyot)} for {line.minutes} min.
                      {:else}You read {mine.english}{#if myAliyot.length}, {names(mine, line.aliyot)}{/if}.{/if}
                    </span>
                  </li>
                {/each}
              </ol>
              {#if nextToPractice}
                <div class="actions">
                  <button type="button" class="primary" onclick={() => go(nextToPractice.hash)}><UiIcon name="play" />Practice {nextToPractice.label}</button>
                  <button type="button" class="secondary" onclick={() => go(mine.hash)}>Open the reading</button>
                </div>
              {/if}
            </div>
          {:else if compact}
            <button type="button" class="card tap rowcard" onclick={() => { picking = true }}>
              <span><strong>Choose a reading</strong><small>Plan your practice</small></span>
              <UiIcon name="arrowRight" />
            </button>
          {:else}
            <div class="card">
              <p class="empty">Choose the reading you are preparing, and My Space will follow your practice until the day you read.</p>
              <button type="button" class="primary" onclick={() => { picking = true }}>Choose a reading</button>
            </div>
          {/if}
        </section>

        {#if study.length}
          <section class="block">
            <h2>This week</h2>
            <div class="card study">
              <p class="total"><strong>{minutes(studySeconds)}</strong><span>of study since Sunday</span></p>
              <ul class="bars">
                {#each study as row (row.reading)}
                  <li><span class="name">{row.english ?? row.reading}</span><i style:--share={`${(row.seconds / studySeconds) * 100}%`}></i><span class="mins">{minutes(row.seconds)}</span></li>
                {/each}
              </ul>
            </div>
          </section>
        {/if}

        {#if lastReading}
          <section class="block">
            <h2>Continue</h2>
            <button type="button" class="card tap rowcard" onclick={() => resume(lastReading as LastReading)}>
              <span>
                <strong dir="auto">{lastReading.parshaName}{#if lastReading.aliyahLabel}, {lastReading.aliyahLabel}{/if}</strong>
                {#if lastReading.audio}<small>{clock(lastReading.audio.time)} of {clock(lastReading.audio.length)}</small>{/if}
              </span>
              <UiIcon name="play" />
            </button>
          </section>
        {/if}

        {#if bookmarks.length}
          <section class="block">
            <div class="bhead"><h2>Bookmarks</h2>{#if bookmarks.length > 3}<button type="button" class="link" onclick={() => { allBookmarks = !allBookmarks }}>{allBookmarks ? 'Show fewer' : 'View all'}</button>{/if}</div>
            <ul class="card list">
              {#each allBookmarks ? bookmarks : bookmarks.slice(0, 3) as bookmark (bookmark.id)}
                <li><button type="button" onclick={() => openBookmark(bookmark)}><UiIcon name="bookmarkFilled" /><strong dir="auto">{bookmark.label}</strong></button></li>
              {/each}
            </ul>
          </section>
        {/if}

      {:else if tab === 'library' && book === null}
        <h1>Library</h1>
        <section class="block">
          <h2>Torah</h2>
          <ul class="card list books">
            {#each library.books as parshiot, i (i)}
              <li><button type="button" onclick={() => { book = i }}>
                <span class="he mid" dir="rtl">{bookNames[i]?.[1]}</span>
                <span><strong>{bookNames[i]?.[0]}</strong><small>{parshiot.length} parshiot</small></span>
                <UiIcon name="chevronLeft" />
              </button></li>
            {/each}
          </ul>
        </section>
        <section class="block">
          <h2>Holidays</h2>
          <ul class="card list books">{#each library.holidays as entry (entry.id)}{@render entryRow(entry, false)}{/each}</ul>
        </section>
        <section class="block">
          <h2>Megillot</h2>
          <ul class="card list books">
            {#each library.megillot as entry (entry.id)}{@render entryRow(entry, false)}{/each}
            {#each megillotToCome as [name, hebrew] (name)}
              <li class="soon"><button type="button" disabled><span class="he mid" dir="rtl">{hebrew}</span><span><strong>{name}</strong><small>Text coming</small></span></button></li>
            {/each}
          </ul>
        </section>

      {:else if tab === 'library' && book !== null}
        <button type="button" class="back" onclick={() => { book = null }}><UiIcon name="chevronLeft" />Library</button>
        <div class="detail-head"><strong class="he big" dir="rtl">{bookNames[book]?.[1]}</strong><h1>{bookNames[book]?.[0]}</h1></div>
        <ul class="card list books">{#each library.books[book] as entry (entry.id)}{@render entryRow(entry, recordedSlugs.has(slugOf(entry)))}{/each}</ul>

      {:else}
        <h1>Settings</h1>
        <section class="block">
          <h2>Reader</h2>
          <ul class="card list books">
            <li><button type="button" onclick={() => { close(); host.openSettings() }}><span><strong>Reading, appearance and playback</strong><small>Layout, theme, highlight, speed and more</small></span><UiIcon name="chevronLeft" /></button></li>
            <li><button type="button" onclick={() => { close(); host.openMedia() }}><span><strong>Downloads and storage</strong><small>Recordings and Torah text saved on this device</small></span><UiIcon name="chevronLeft" /></button></li>
          </ul>
        </section>
        <section class="block">
          <h2>App</h2>
          <ul class="card list books">
            {#if RELEASE_LABEL}<li class="plainrow"><span><strong>Version</strong></span><span class="value">{RELEASE_LABEL}</span></li>{/if}
            <li><button type="button" onclick={() => { close(); host.openAbout() }}><span><strong>About Tikkun</strong></span><UiIcon name="chevronLeft" /></button></li>
          </ul>
        </section>
        <section class="block">
          <h2>Experimental</h2>
          <label class="card settings-field mod-switch preview">
            <span class="preview-copy"><strong>My Space</strong><small id="preview-return">Turn off to return to the classic Reader.</small></span>
            <input type="checkbox" role="switch" aria-checked="true" aria-label="My Space" aria-describedby="preview-return"
              checked onchange={async event => {
                const input = event.currentTarget
                if (!await host.turnOffPreview()) {
                  input.checked = true
                  notice = 'Could not turn off My Space. Check your browser storage.'
                }
              }} />
          </label>
        </section>
      {/if}
    </main>

    <FloatingPill {tabs} active={tab} onselect={id => { tab = id as HomeTab; book = null }} />

    {#if picking}
      <button type="button" class="scrim" aria-label="Close" tabindex="-1" onclick={() => { picking = false }}></button>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Which reading are you preparing?">
        <div class="grab" aria-hidden="true"></div>
        <h2>Which reading are you preparing?</h2>
        <ul class="card list books">
          {#each readings as reading (reading.runId)}
            <li><button type="button" aria-pressed={reading.runId === mine?.runId} onclick={() => chooseReading(reading)}>
              <span class="he mid" dir="rtl">{reading.hebrew}</span>
              <span><strong>{reading.english}</strong><small>{capital(relativeDay(reading))} · {shortDate.format(reading.date)}</small></span>
              {#if reading.runId === mine?.runId}<UiIcon name="check" />{/if}
            </button></li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
{/if}

<style>
  .home {
    --home-ink: var(--page-ink-color); --home-accent: #1d5fbf; --home-accent-ink: #fff; --home-notice: #d9363e;
    --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
    position: fixed; inset: 0; z-index: 400; background-color: var(--paper-color); background-image: linear-gradient(var(--light-accent-color), var(--light-accent-color));
    color: var(--text-color); font-family: 'Noto Sans Hebrew UI', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 15px; line-height: 1.4;
  }
  /* The mobile My Space tab overrides these shared shell colors below. */
  @supports (color: light-dark(#000, #fff)) {
    .home { --home-accent: light-dark(#1d5fbf, #e3b64b); --home-accent-ink: light-dark(#fff, #1c1504); --home-notice: light-dark(#d9363e, #ff6b6b); }
  }
  .home :global(.ui-icon) { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .home button { margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .home button:focus-visible { outline: 2px solid var(--home-accent); outline-offset: 2px; border-radius: 8px; }
  .canvas { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; padding: max(20px, env(safe-area-inset-top)) 16px calc(100px + env(safe-area-inset-bottom)); }
  .canvas > * { max-width: 560px; margin-inline: auto; }
  .home.reading-first {
    --home-accent: #0064d1;
    --home-accent-ink: white;
    --reading-action: #006de5;
  }
  @supports (color: light-dark(#000, #fff)) {
    .home.reading-first {
      --home-accent: light-dark(#0064d1, #4da5ff);
      --reading-action: light-dark(#006de5, #0070e8);
    }
  }
  .reading-first .canvas {
    bottom: calc(78px + env(safe-area-inset-bottom));
    padding-bottom: 22px;
    scroll-padding-bottom: 22px;
    scrollbar-width: none;
  }
  h1 { margin: 6px auto 20px; font: 400 32px/1.1 'Lora', Georgia, serif; letter-spacing: -0.01em; color: var(--home-ink); }
  h2 { margin: 0 2px; font: 400 20px/1.2 'Lora', Georgia, serif; color: var(--home-ink); }
  small, .head span, .hint, .empty { color: var(--light-text-color); font-size: 14px; }
  .notice { padding: 10px 14px; border-radius: 12px; background: var(--medium-accent-color); font-size: 14px; }
  .block { display: grid; gap: 10px; margin-bottom: 24px; }
  .bhead { display: flex; justify-content: space-between; align-items: baseline; }
  .card { display: grid; gap: 14px; width: 100%; padding: 16px; border-radius: 14px; background: var(--paper-color); text-align: left; }
  .home button.card { padding: 16px; background: var(--paper-color); }
  .tap { transition: transform 140ms var(--ease-out); }
  .tap:active { transform: scale(0.985); }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .head div { display: grid; gap: 3px; }
  .head .plain { color: var(--home-ink); font-weight: 600; }
  .he { font: 400 34px/1.4 'ShlomosemiStam', serif; color: var(--home-ink); }
  .he.big { font-size: 56px; line-height: 1.25; }
  .he.mid { font-size: 24px; line-height: 1.3; min-width: 0; }
  .hero { gap: 16px; }
  .lead { margin: 0; font-size: 24px; line-height: 1.15; letter-spacing: -0.01em; text-wrap: balance; }
  .hero .he { flex: none; font-size: 38px; line-height: 1.15; }
  .home .listen { display: flex; justify-content: center; align-items: center; gap: 8px; width: 100%; min-height: 52px; padding: 0 18px; border-radius: 14px; background: var(--home-accent); color: var(--home-accent-ink); font-size: 17px; font-weight: 600; transition: transform 140ms var(--ease-out); }
  .home .listen:active, .home .primary:active, .home .secondary:active { transform: scale(0.97); }
  .listen :global(.ui-icon) { width: 22px; height: 22px; }
  .hint, .empty { margin: 0; }

  .strip { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; margin: 0; padding: 0; list-style: none; }
  .home .strip button, .strip span { display: grid; place-items: center; width: 100%; height: 32px; border-radius: 6px; background: var(--light-accent-color); color: var(--light-text-color); font-size: 12px; font-variant-numeric: tabular-nums; }
  .home .strip .mine { background: var(--medium-accent-color); color: var(--text-color); box-shadow: inset 0 0 0 1px var(--heavy-accent-color); }
  .home .strip .done { background: var(--reading-action, var(--home-accent)); color: var(--home-accent-ink); box-shadow: none; }
  .home .strip .done:not(.mine) { opacity: 0.55; }
  .marks { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
  .marks li { display: inline-flex; align-items: center; gap: 2px; padding-left: 10px; border-radius: 8px; background: var(--light-accent-color); }
  .home .marks button { display: grid; place-items: center; width: 30px; height: 30px; color: var(--light-text-color); }
  .marks :global(.ui-icon) { width: 14px; height: 14px; }

  .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px 4px; margin: 0; padding: 0; list-style: none; }
  .days li { display: grid; justify-items: center; gap: 1px; padding: 3px 0 4px; font-variant-numeric: tabular-nums; }
  .dow { color: var(--light-text-color); font-size: 11px; font-weight: 500; }
  .days span { width: 30px; line-height: 30px; border-radius: 50%; font-size: 15px; text-align: center; }
  .days i { width: 5px; height: 5px; border-radius: 50%; }
  .days .past span { color: var(--light-text-color); }
  .days .today span { background: var(--medium-accent-color); color: var(--home-ink); font-weight: 600; }
  .days .practiced i { background: var(--home-accent); }
  .days .arrived i { box-shadow: inset 0 0 0 1.5px var(--home-accent); }
  .days .reading span { background: var(--home-accent); color: var(--home-accent-ink); font-weight: 600; }
  .journal { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .journal li { display: grid; grid-template-columns: 84px 1fr; gap: 10px; align-items: baseline; font-size: 14px; }
  .journal time { color: var(--light-text-color); white-space: nowrap; }
  .journal .now time { color: var(--home-accent); font-weight: 600; }

  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .home .primary, .home .secondary { display: inline-flex; justify-content: center; align-items: center; gap: 6px; min-height: 42px; padding: 0 16px; border-radius: 12px; font-weight: 600; white-space: nowrap; transition: transform 140ms var(--ease-out); }
  .home .primary { background: var(--home-ink); color: var(--paper-color); }
  .home .secondary { background: var(--medium-accent-color); }
  .primary :global(.ui-icon) { width: 18px; height: 18px; }
  .home .link { color: var(--home-accent); font-size: 14px; }

  .study { gap: 12px; }
  .total { display: flex; align-items: baseline; gap: 8px; margin: 0; }
  .total strong { font: 400 28px/1 'Lora', Georgia, serif; color: var(--home-ink); }
  .bars { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .bars li { display: grid; grid-template-columns: 110px 1fr auto; align-items: center; gap: 10px; font-size: 14px; }
  .bars i { display: block; height: 8px; border-radius: 4px; background: var(--light-accent-color); overflow: hidden; }
  .bars i::after { content: ''; display: block; width: var(--share); height: 100%; border-radius: 4px; background: var(--home-accent); }
  .bars .mins { color: var(--light-text-color); font-variant-numeric: tabular-nums; }

  .rowcard { grid-template-columns: 1fr auto; align-items: center; }
  .rowcard span { display: grid; gap: 1px; }
  .reading-first .rowcard { text-align: left }
  .rowcard :global(.ui-icon) { color: var(--home-accent); }
  .list { gap: 0; padding: 0; margin: 0; list-style: none; }
  .list li + li { box-shadow: inset 0 1px 0 var(--light-accent-color); }
  .home .list button { display: grid; grid-template-columns: 18px 1fr; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 16px; text-align: left; }
  .list :global(.ui-icon) { width: 18px; height: 18px; color: var(--light-text-color); }
  .home .books button { grid-template-columns: minmax(92px, 38%) minmax(0, 1fr) 16px; gap: 14px; min-height: 60px; }
  .home .books button:not(:has(.he)) { grid-template-columns: minmax(0, 1fr) 16px; }
  .books button > span:not(.he) { display: grid; gap: 2px; }
  .books button > :global(.ui-icon:last-child) { transform: scaleX(-1); }
  .home .soon button { cursor: default; }
  .soon .he, .soon strong { color: var(--light-text-color); }
  .reading-first .rowcard strong { color: var(--home-ink) }
  .plainrow { display: flex; justify-content: space-between; align-items: center; min-height: 56px; padding: 8px 16px; }
  .preview { --reader-focus-color: var(--home-accent); grid-template-columns: 1fr auto; align-items: center; cursor: pointer; border: 0; }
  .preview-copy { display: grid; gap: 2px; }
  .value { color: var(--light-text-color); font-variant-numeric: tabular-nums; }
  .rec { display: inline-flex; align-items: center; gap: 4px; color: var(--home-accent); font-size: 12px; }
  .rec :global(.ui-icon) { width: 14px; height: 14px; color: var(--home-accent); }
  .home .back { display: inline-flex; align-items: center; gap: 2px; min-height: 40px; margin-left: -6px; padding: 0 8px 0 2px; color: var(--home-accent); }
  .canvas > .back { display: flex; }
  .detail-head { display: grid; justify-items: start; margin-top: 4px; margin-bottom: 20px; }
  .detail-head h1 { margin: 0 0 4px; }

  .home .scrim { position: absolute; inset: 0; z-index: 30; background: #0005; animation: fade 160ms ease-out; }
  .sheet { position: absolute; left: 0; right: 0; bottom: 0; z-index: 31; max-height: 78%; overflow-y: auto; padding: 8px 16px max(24px, env(safe-area-inset-bottom)); border-radius: 20px 20px 0 0; background-color: var(--paper-color); background-image: linear-gradient(var(--light-accent-color), var(--light-accent-color)); box-shadow: 0 -12px 40px -16px #0006; animation: rise 300ms cubic-bezier(0.32, 0.72, 0, 1); }
  .sheet > * { max-width: 560px; margin-inline: auto; }
  .sheet h2 { margin-bottom: 12px; }
  .sheet [aria-pressed='true'] strong { color: var(--home-accent); }
  .sheet .books button > :global(.ui-icon:last-child) { transform: none; color: var(--home-accent); }
  .grab { width: 36px; height: 5px; margin: 0 auto 14px; border-radius: 3px; background: var(--heavy-accent-color); }
  @keyframes rise { from { transform: translateY(100%); } }
  @keyframes fade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .sheet { animation: fade 160ms ease-out; } }
</style>
