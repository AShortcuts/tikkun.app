# Read by Date

Infrastructure and mobile Library implementation approved 2026-12-14. Desktop remains a mockup.

## My Space mobile preview — Reading first

- [x] Match the approved reading-first layout with blue actions in light and dark mode.
- [x] Start with the week, expand to the month, and keep the selected date across navigation and region changes.
- [x] Open the selected service and aliyot in the Reader, including the companion Shabbat reading.
- [x] Preserve practice, Library, Settings, desktop, and the preview switch.
- [x] Compare against the mockup and previous screen, exercise both appearances, and run the gate.

## Mobile Library

- [x] Expand Coming Up from a week to a month in place. Keep the date selected and support Today, Next reading and date navigation.
- [x] Show the region, Hebrew and civil dates, service choices, reading links and correct aliyah destinations.
- [x] Reuse the original Library capsules for regular and expandable weekday aliyot in the calendar and parsha entries.
- [x] Preserve the Library header, search, Coming Up cards, Torah book buttons, book pages, Back navigation, and More destinations.
- [x] Verify on mobile, check the desktop boundary and run the project gate.

## Infrastructure

- [x] Resolve Monday, Thursday and prior Shabbat Mincha alongside special readings, by region.
- [x] Keep dated service and aliyah identity through Reader, links, bookmarks and practice.
- [x] Provide Today, Next reading, civil and Hebrew date lookup, no-reading days, service choices and parsha shortcuts.
- [x] Preserve current schedule by default and support all readings as an option.
- [x] Reuse word cues for bounded, highlighted playback including multiple source files, preferring dedicated audio and allowing text only.
- [x] Integrate print, native schedule, widgets and Shortcuts.
- [x] Compare mobile and desktop Library mockups, using “Monday, Thursday & Prior Shabbat Mincha” with explanation.
- [x] Verify calendar exceptions, links, playback and gate.

## Decisions without explicit guidance

- Use the existing 550px mobile breakpoint. Keep the preview off by default. Use the device's current civil date on first open and the Reader's regional calendar settings.

- Show the week under the existing shortcuts at the 550px compact breakpoint. Open the reading after date selection or month expansion. Keep the region control in the calendar and in More.
- Keep local civil midnight as the date boundary. Keep the existing schedule as the default.
- Today returns all Torah services on that day. Next advances to the next day with a reading. Show services on the selected day together.
- A dated link follows the reader's Israel or Diaspora calendar. The undated weekday shortcut follows the named parsha regardless of region.
- A missing cut time cannot silently expand a weekday aliyah into a full Shabbat recording.

## Verification

[My Space comparison](../prototypes/read-by-date/my-space-reading-first.png) shows the previous screen, approved mockup and mobile implementation at 402 × 884. Chromium and WebKit checks covered the compact and wide layouts, Shabbat Mincha, switching regions, choosing a practice reading, and opening dated readings. The gate passed with 829 tests, and 11 focused browser tests passed. Physical phone testing remains open.

[Mobile Library screenshots](../prototypes/read-by-date/mobile-library.png) and [theme correction comparison](../prototypes/read-by-date/mobile-theme-comparison.png) captured from the Svelte Reader at 390 × 844. Chromium and WebKit checks covered mobile widths of 320, 390 and 550px, with the regular desktop picker at 551 and 1280px. Eight focused browser tests passed, including the book return path. Physical phone testing remains open.

Across Hebrew years 5777–5795 in Israel and the Diaspora, all 10,401 Torah runs reopened in the same region with the same titles and divisions, including 5,355 short services. This checks consistency within the schedule, not independent validation of every custom.

The local audio catalog provided complete word cues for 54 of 162 weekday aliyot. The other 108 had no audio. Browser tests exercised Vayeshev clipping and a two-recording Vayelech aliyah. Native package tests and an unsigned simulator build passed. Physical-device widget and Shortcuts interaction remain untested.
