<script lang="ts">
  import MobileAliyahChoices from './MobileAliyahChoices.svelte'
  import UiIcon from './UiIcon.svelte'
  import type { ParshaPickerEntry } from './parsha-picker-model.ts'
  import { weekdayChoices } from './read-by-date.ts'

  let { entries, navigateLink }: {
    entries: ParshaPickerEntry[]
    navigateLink: (event: MouseEvent, href: string) => void
  } = $props()

  let expandedEntry = $state<string | null>(null)
  let groupIndex = $state(0)

  function toggleEntry(entry: ParshaPickerEntry) {
    expandedEntry = expandedEntry === entry.id ? null : entry.id
    groupIndex = 0
  }
</script>

<section class="mobile-library-section mod-detail-list">
  <div class="mobile-library-section-heading">
    <h2>Parsha</h2>
  </div>
  <ol class="mobile-parsha-list">
    {#each entries as entry (entry.id)}
      <li class="mobile-parsha-card" class:is-expanded={expandedEntry === entry.id}>
        <div class="mobile-parsha-card-row">
          <a class="mobile-parsha-card-link" data-mobile-parsha={entry.id}
            href={entry.href} onclick={event => navigateLink(event, entry.href)}>
            <span class="mobile-parsha-title">
              <span lang="en" dir="ltr" title={entry.englishLabel}>{entry.englishLabel}</span>
              <strong lang="he" dir="rtl">{entry.label}</strong>
            </span>
          </a>
          {#if entry.aliyahGroups.length}
            <button class="mobile-parsha-aliyah-toggle" type="button"
              aria-label={`Choose aliyah for ${entry.englishLabel}`}
              aria-expanded={expandedEntry === entry.id}
              aria-controls={`${entry.id}-mobile-aliyot`} onclick={() => toggleEntry(entry)}>
              <UiIcon name="chevronDown" />
            </button>
          {/if}
        </div>
        {#if expandedEntry === entry.id}
          {@const group = entry.aliyahGroups[groupIndex]}
          <div class="mobile-aliyah-choices" id={`${entry.id}-mobile-aliyot`}>
            <h3 class="mobile-aliyah-choices-heading">Choose Aliyah</h3>
            {#if entry.aliyahGroups.length > 1}
              <fieldset class="mobile-aliyah-groups" aria-label={`Reading for ${entry.englishLabel}`}>
                {#each entry.aliyahGroups as choice, i (choice.label)}
                  <button type="button" class:is-active={groupIndex === i}
                    aria-pressed={groupIndex === i} onclick={() => groupIndex = i}>{choice.label}</button>
                {/each}
              </fieldset>
            {/if}
            {#key group}
              {@const short = groupIndex === 0 ? entry.weekday?.() : group.slug ? weekdayChoices(group.slug) : null}
              <MobileAliyahChoices
                full={group.choices}
                short={short?.aliyot ?? []} {navigateLink} />
            {/key}
          </div>
        {/if}
      </li>
    {/each}
  </ol>
  {#if !entries.length}
    <p class="mobile-library-empty">No parshiyot available.</p>
  {/if}
</section>
