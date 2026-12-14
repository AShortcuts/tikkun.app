# Roadmap

Planned and shelved work, collected 2026-11-02. Items are grouped by area, not ranked. Remove an item when it ships or is dropped.

## Reader features

- **Read by Date on desktop (2026-12-14)** — [Infrastructure and mobile Library](read-by-date-plan.md) implemented. The [mobile version](../prototypes/read-by-date/mobile-library.png) keeps the existing Library theme and navigation. Desktop remains a mockup pending explicit approval. Preserve the existing controls and keep the desktop design on one continuous page.

- **Passage highlighting and share links:** a soft highlight over a chosen range, an option to dim everything outside it, and share links that encode the start and end verses. Proposed October 8; nothing built.
- **More megillot:** Ruth, Kohelet, Shir HaShirim and Eicha. Decided 2026-11-29: they reuse the Reading layout, one pasuk per row, with a perek row in place of the aliyah row and no Match choice. A Continuous option (pesukim running on in paragraphs with inline numbers) may be added to Reading later. [eicha-flow-layout-guide.md](eicha-flow-layout-guide.md) still applies to the text source and data, and its separate flow styles are not needed.
- **One Side Reading wider than a phone:** built 2026-11-29 from the approved [mockups](../prototypes/reading-tablet-width/image-mockups); screenshots of the build are in [prototypes/reading-tablet-width/qa](../prototypes/reading-tablet-width/qa). Not yet tested by hand.
  - **Column:** centered with equal margins at every width from 551 px. It is 36rem wide up to a 1040 px window and grows to 54rem on wide windows, and a larger Reading text size widens it.
  - **Aliyah rows:** the aliyah label, play button and copy-link button sit on a row above the aliyah's first pasuk, at every width. The right-hand rail is gone from One Side Reading. Aliyot that start at the same pasuk share one row in reading order, each with its pasuk range.
  - **Named first aliyah:** the reading's title stands for ראשון, so every layout names it with the title. One Side Reading puts it after the title on the aliyah row: `לך־לך • ראשון`, `ראש חודש כסלו • ראשון`, `סוכות חול המועד יום א׳ • ראשון`. On Chol HaMoed Sukkot, where ראשון shares its row with רביעי, the row drops the pasuk ranges between 551 and 660 px to fit. Match and Two Sided Reading put ראשון on its own line under the title in the rail, in the same size and color as the title ([mockups](../prototypes/reading-tablet-width/image-mockups/first-aliyah-in-rail-match.png) it was built from, option B at full size).
  - **Text outside the reading:** the reader shows whole Torah columns, so a dated reading also shows the rest of its columns: text before the first aliyah, after the last one, and between aliyot where the reading skips. Reading dims that text and its pasuk numbers to 40%, in both One Side and Two Sided. Match leaves it as it is. Lines outside the reading, counted 2026-11-29: Rosh Chodesh 17 of 42, Chol HaMoed Sukkot 70 of 84, a Chanukah weekday 64 of 84, the Tenth of Tevet 96 of 126 (a whole column sits between its two parts), Shabbat Vayeshev 65 of 252 plus 53 of 84 around its Chanukah maftir. A parsha opened from the parsha list has none, because the neighbouring parshiot carry their own headers.
  - **Torah column numbers in Reading:** Reading used to hide them. As in Match, each column's number now sits centered above the column and shows on hover or press. The first column's number is Match's size at every width and sits just under the aliyah bar, with a hover area filling the space down to the first line, so it can be reached while the bar is showing. One Side Reading from 551 px has 1.25rem more space under the toolbar to make room for it. Reading has no gap between later columns, so their numbers stay small and sit in the space above the column's first line.
    - **Decided 2026-11-29:** later column numbers stay small with no gap above each column, since people use Match to find a place in the scroll ([mockup of the gap that was not chosen](../prototypes/reading-tablet-width/image-mockups/later-column-numbers-now-vs-gap.png)).
  - **Match labels no longer stretch rows (2026-11-29):** a label taller than its Torah row hangs beside the rows below it, so every row keeps its height (Rosh Chodesh's first row was 105 px against 58 px, Chol HaMoed Sukkot's 163 px). Where a label would reach the next one, the next one moves down to sit under it ([mockup](../prototypes/reading-tablet-width/image-mockups/match-long-label-row-now-vs-proposed.png)).
  - **Progress rail and labelled ends (every layout):** the progress percentage for an aliyah with a `סוף` label runs from its start to that label. Before, it ran to the next aliyah's start, so ראשון on Rosh Chodesh reached 100% where שני begins, and the last aliyah of a dated reading kept counting through the unread text after it.
  - **End rows:** a quiet row such as `סוף ראשון` sits under the last pasuk of an aliyah wherever Match shows that label (Rosh Chodesh, Chol HaMoed Sukkot).
  - **Current aliyah:** the aliyah whose recording is playing, or otherwise the one the aliyah bar highlights, gets a bold label and a heavier line on its start and end rows. A row that starts inside the aliyah before it (maftir, שני on Rosh Chodesh) has no line unless it is the current one.
  - **Bracket:** the bracket in the margin joins the current aliyah's start row to its own `סוף` row, and shows only for an aliyah that overlaps another one (ראשון on Rosh Chodesh, רביעי on Chol HaMoed Sukkot). Every aliyah that closes at the next aliyah header has no bracket, including שביעי and maftir, שני on Rosh Chodesh and ראשון on Chol HaMoed Sukkot.
  - **Bracket on hover:** in a Torah column that holds an aliyah with a bracket of its own (ראשון on Rosh Chodesh, רביעי on Chol HaMoed Sukkot), resting a mouse pointer on any aliyah's header row or `סוף` row shows that aliyah's bracket until the pointer leaves the row. It works whichever aliyah is current, including while the column's own bracket is hidden because another aliyah is current. In a column with no such aliyah, hovering shows none. Touch does not trigger it.
  - **Default aliyah where aliyot overlap (every layout, 2026-11-29):** scrolling makes current the aliyah that started most recently, and of aliyot that start at the same pasuk the one read first. On Chol HaMoed Sukkot that is ראשון, then שני, then שלישי. An aliyah that repeats earlier pesukim (רביעי on Chol HaMoed Sukkot and Hoshana Raba, maftir on Eikev and Nitzavim) is current only when it is picked in the aliyah bar or its recording plays.
  - **Top of a reading (every layout, 2026-11-29):** while the reader rests at the very top, the current aliyah is the one at the top of the screen, where it used to be the one at the middle. A short reading such as Rosh Chodesh opens with ראשון current and changes to שני on the first scroll down. A link to a pasuk that rests at the top keeps that pasuk's aliyah, and so does an aliyah picked in the aliyah bar. The link in the address bar follows the same rule.
  - **Pasuk numbers:** every pasuk has its own number in Reading, centered in its slot, where a Torah line with two pesukim used to share a label such as `לז:א-ב`.
  - **Label data:** each aliyah label now carries its pasuk, whether it is a start or an end, its aliyah and its run (`AliyahLabel` in `app/view-model/aliyah-labeller.ts`).
  - **Two Sided Reading** keeps the rail, and now shows the end labels in it.
  - **Gap beside the play button:** in Two Sided Reading the rail's play button now stands 0.4rem clear of the pasuk number beside it. They used to touch ([before](../prototypes/reading-tablet-width/qa/two-sided-number-against-play-button.png)).
- **Bar Mitzvah family design:** English and Hebrew parsha names, numbered aliyah labels, a language toggle, finding the parsha by date, a Learn section and a `/bar-mitzvah` page. Mockups only (October 7).
- **Loading screen:** decided 2026-11-30 to keep the diagonal doors. The faint line through the aleph while it loads is fixed: a whole aleph shows until the doors start to move. Other ideas stay at `/prototypes/loading-doors/` in development.
  - **Ark doors for a tutorial or video showcase:** the ark doors option (the aleph rises above two doors that swing open) may suit a tutorial or promotional video.
  - **Gilded welcome for VIPs:** the gilded aleph with a "Welcome" line could be kept for special visits. Probably a student whose bar or bat mitzvah parsha is this week; not decided.
- **Navigation and settings redesign:** prototype D (My Space, Library, Settings, a floating pill and a full-screen reader) is the current direction for phones, at `/prototypes/navigation/` in development, with a desktop mockup under Device > Desktop. Keep all the prototypes until a design is finalized; some parts of the earlier ones may be merged later.
  - **Built on 2026-11-24, behind the preview switch:** the practice log, recording arrivals, the audio position in the last reading, and first versions of My Space, Library and Settings with the floating pill (`app/home`, `app/practice`). The switch defaults to off and remembers the choice in this browser. Open Reader Settings > More > Experimental > My Space to try it, then Settings > Experimental to return to the Reader. The preview link applies once and clears its parameter. You can also turn it on with `/reader/?preview-my-space=on` (`=off` turns it off), or with "Turn on My Space preview" in search once admin tools are unlocked. The practice log and recording arrivals record for everyone.
  - **Reading first (2026-12-14)** — The [mobile My Space preview](../prototypes/read-by-date/my-space-reading-first.png) opens on the selected reading with a week that expands to a month. The date, service and region determine which reading and aliyot open. The preview remains opt-in.
  - **To do later (2026-11-24):**
    - Continue returns to the reading; make it also start the recording at the saved position.
    - "Listen to" opens the reading; make it start the recording.
    - Settings in the new screens only opens today's Reader Settings and Media & Storage. Rebuild every setting in the new design and check it against the [inventory](../prototypes/navigation-settings/inventory.md) before removing the switch.
    - Library in the new screens has no search, calendar settings or aliyah choices yet; today's Library panel still has them.
    - Removing a bookmark from the bookmarks list, and What's New.
    - Check the offline size budget with a production build, and run the full browser and WebKit suites.
    - Check on an iPhone: listening with the screen locked may not be counted, and the pill's sliding bubble.
  - **Agreed on 2026-11-24:**
    - The new screens stay behind a switch saved on the device, off for everyone, until they reach full parity with today's settings and abilities ([inventory](../prototypes/navigation-settings/inventory.md)).
    - A practice log is kept on the device and starts recording quietly before My Space is visible.
    - An aliyah counts as practiced after its recording plays for 30 seconds or 20% of its length. Interacting with an aliyah without audio also counts as engagement. A practiced mark can be removed by hand.
    - "Recordings arrived" is dated by the day the device first received the web build that brought the recording.
    - Continue shows and resumes the audio position.
    - Build order: the saved data first, then My Space on real data, then Library, Settings and the bookmarks list in the new shell. The full-screen reader and reminders come after.
  - **Ask later (2026-11-24):**
    - How long an aliyah must be read without audio before it counts as practiced (two minutes for now), and whether study time counts audio only or any active time in the reader (both for now).
    - Empty states for a new user with no chosen reading, practice or bookmarks.
    - How aliyot are chosen, and where Maftir and the haftarah go beside the seven boxes.
    - Which readings can be chosen (holidays, double parshiot, a date months away) and how many calendar weeks to show.
    - What happens to Your reading after its Shabbat passes.
    - Whether the reminders switch appears on the website, which cannot send scheduled reminders.
    - Whether the light theme also moves off the blue accent.
    - Desktop layout: a mockup is in the prototype page; no desktop changes in the app until it is approved.
- **First-run introduction and What's New page:** a short introduction for first-time users, and a What's New page after big updates. The approach is still open. Both can ship as web updates, without an App Store update. The introduction is also a natural moment to offer notifications.
- **Notifications for new recordings and releases:** design still to finish; it ships in App Store v1.2. The low-infrastructure option for iPhone is background refresh plus local notifications that reuse the signed update feed. The website would need Web Push or a "new since your last visit" marker.
- **Android:** publish on Google Play once iPhone features are complete. Needs Android versions of the iOS-only native pieces and protection for downloaded recordings in the home-screen app.

## Recordings and cues

- **Nasso aliyah 4:** re-record the audio, then generate and review its cues.
- **Word starts after long held notes:** the aligner places some words too late (or early) after a held note. The "possible late start" flag catches some of them. A real fix would combine the loudness drop with pitch tracking, or learn from reviewed corrections.
- **Noach aliyah 6, Bereishit 9:24:** the verse now has `עָ֥שָׂה ל֖וֹ` as two words, so לוֹ got its own cue with a placeholder start of 1:41.19, halfway between עָשָׂה and בְּנוֹ. Set its real start in the cue editor by ear.
- **Aligner decisions still open:** aligning passages shorter than an aliyah, following along live while someone reads, and accuracy for readers other than Yoni Davidov.

## App Store v1.2

- **On hold:** ship it together with notifications and a redesigned App Store product page header, so there's no need for another App Store update for a while.
- **What it adds:** on-phone storage for recordings and cues from the website, the print plugin and device info for analytics. Version 1.1 already handles their absence.
- **App Store page:** redesign the header artwork and redo the screenshots with the updated app-store-screenshots skill, since the current ones no longer match the app's design.
- **After it goes live:** set `latest` to `1.2` in `config/app-store.json`. Raise `minimum` only if a later release cannot run on 1.1 (see [ADR 0006](adr/0006-website-decides-the-version.md)).
- **Optional:** let 1.1 send analytics with browser device info instead of skipping the check-in.

## Known issues

- In the single-aliyah phone view, the highlight starts about 260 px above center and drifts down over the first lines. Adding space when Play starts was built and is turned off.
- In Safari, toggling nekudot shifts the focal word by about 45 px.
- **Fixed 2026-11-29:** Safari lost the text selection when going from Settings to Print. The reader now keeps the last selection made in the Torah text until the next press on the text, and Print uses it (`rememberTextSelection` in `app/printing/print-selection.ts`).
- **Fixed 2026-11-29:** in Match on a phone, rows longer than the screen wrapped onto a second line: 1,197 rows at 320 px, 44 at 340 px and 13 at 386 px. Most of the rows past 340 px are in column 78, in and around the Song of the Sea, where the scroll packs more words into a row. Each column's text now shrinks just enough for its longest row, as it already did from 551 px, and the song is sized on its own. The row spacing shrinks by the same amount, so the smaller rows don't look set apart. A whole-Torah check found no wrapped rows at 320, 340 or 600 px.

## Checks still to run

- Safari print retests, and printing on a real printer.
- On an iPhone: tapping a word during playback no longer flashes the previous word, and auto-scroll follows the tap. The first fix (2026-11-24) shipped in web release v2026.11-r4 and did not solve it. A second fix (2026-11-29, uncommitted) holds the tapped word's start time while the iOS engine reloads the recording and through the position it then reports, which iOS rounds to 1/600 s and so can land up to 1.7 ms before the word (73% of cue start times round down). Both fixes are JavaScript only and reach the app as web updates.
- On an iPhone: the release setup, the browser focal center, keeping the screen awake during playback, a 1.1 phone installing the next web update, and the App Store Update Prompt's link.
- App updates (2026-11-30, uncommitted, see `docs/app-updates.md` "Automatic Apply"): on a real iPhone, opening the Home Screen web app with a release waiting shows **Updating…** and opens on the new version; in the iPhone app, the capsule returns after 30 minutes away.
  - **To decide:** every production push becomes a release for everyone, including pushes that change no app files (`scripts/build-pages-updates.ts` always allocates one). Cloudflare Pages build watch paths could skip pushes that only touch folders such as `docs/`, `prototypes/` and `experiments/`.

## Torah text to verify by hand

Compared 2026-11-23 against Miqra al pi ha-Masorah (MAM, the Reader's base text, on Sefaria), TanakhML, the Chabad Tanakh, the ArtScroll Stone Chumash app data (`Content/Library/XML/Chumash/original/`) and the paper tikkun scans (`Parashat Tikkun (complete) optimized/<column>.JPG`). In the Reader's text, `ketiv#[kri]` marks a pair.

- **Bereishit 25:3, the second דדן (column 26, row 31).** The sources split on the accent, so check it by hand. The Reader has a zakef katan, `דְדָ֔ן` (U+0594), as do Miqra al pi ha-Masorah ([Sefaria](https://www.sefaria.org/Genesis.25.3)) and [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=1&prq=25&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls). A revia, `דְדָ֗ן` (U+0597), appears in the [Chabad Tanakh](https://www.chabad.org/library/bible_cdo/aid/8220/jewish/Chapter-25.htm), in both editions of the [Chabad Torah Reading for Chayei Sarah](https://www.chabad.org/parshah/torahreading.asp?aid=2492502&p=complete) (Judaica Press and Chabad House Publications), in the ArtScroll Stone Chumash app data (`chu-org-1-25.xml`) and, as a single diamond, in the paper tikkun scan (`Parashat Tikkun (complete) optimized/26.JPG`, row 31). Every source puts the etnachta on the first דדן. Compared 2026-11-23.

**Kri/ketiv left as it was.** Each row is a tie, a kri that one or two sources mark, or a place where the Reader differs from the majority. The paper tikkun was unread for the נער rows.

| Verse | Column:row | Reader now | Kri in question | Sources with the kri | Sources without | Where to look |
|---|---|---|---|---|---|---|
| Shemot 32:19 | 99:35 | `מִיָּדָו֙#[מִיָּדָיו֙]` | kri מידיו | TanakhML, ArtScroll | MAM, Chabad | [Sefaria](https://www.sefaria.org/Exodus.32.19), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=2&prq=32&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/9893/jewish/Chapter-32.htm), ArtScroll `chu-org-2-32.xml`, paper `99.JPG` |
| Bamidbar 12:3 | 167:20 | `עָנָ֣ו#[עָנָ֣יו]` | kri עניו | TanakhML, Chabad | MAM, ArtScroll | [Sefaria](https://www.sefaria.org/Numbers.12.3), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=4&prq=12&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/9940/jewish/Chapter-12.htm), ArtScroll `chu-org-4-12.xml`, paper `167.JPG` |
| Bamidbar 23:13 | 183:9 | `לך#[לְכָה־ ]נָּ֨א` | kri לכה for ketiv לך | MAM, TanakhML | Chabad, ArtScroll, paper | [Sefaria](https://www.sefaria.org/Numbers.23.13), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=4&prq=23&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/9951/jewish/Chapter-23.htm), ArtScroll `chu-org-4-23.xml`, paper `183.JPG` |
| Bereishit 13:3 | 13:4 | `אׇֽהֳלֹה֙#[אָֽהֳלֹו֙]` | kri אהלו | TanakhML | MAM, Chabad, ArtScroll | [Sefaria](https://www.sefaria.org/Genesis.13.3), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=1&prq=13&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/8208/jewish/Chapter-13.htm), ArtScroll `chu-org-1-13.xml`, paper `13.JPG` |

**Kri added on 2026-11-24 with the paper tikkun as the deciding third vote.** Confirm the paper reading.

| Verse | Column:row | Reader now | Kri in question | Sources with the kri | Sources without | Where to look |
|---|---|---|---|---|---|---|
| Bereishit 33:4 | 38:16 | `צַוָּארָ֖ו#[צַוָּארָ֖יו]` | kri צואריו | Chabad, ArtScroll, paper | MAM, TanakhML | [Sefaria](https://www.sefaria.org/Genesis.33.4), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=1&prq=33&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/8228/jewish/Chapter-33.htm), ArtScroll `chu-org-1-33.xml`, paper `38.JPG` |
| Bereishit 34:3 | 39:3 | `הַֽנַּעֲרָ֔#[הַֽנַּעֲרָ֔ה]` | kri with ה, both words in the verse | Chabad, ArtScroll, paper | MAM, TanakhML | [Sefaria](https://www.sefaria.org/Genesis.34.3), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=1&prq=34&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/8229/jewish/Chapter-34.htm), ArtScroll `chu-org-1-34.xml`, paper `39.JPG` |
| Vayikra 23:13 | 140:29 | `וְנִסְכֹּ֥ה#[וְנִסְכּ֥וֹ]` | kri ונסכו | Chabad, ArtScroll, paper | MAM, TanakhML | [Sefaria](https://www.sefaria.org/Leviticus.23.13), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=3&prq=23&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/9924/jewish/Chapter-23.htm), ArtScroll `chu-org-3-23.xml`, paper `140.JPG` |
| Devarim 33:9 | 244:29 | `בָּנָ֖ו#[בָּנָ֖יו]` | kri בניו | TanakhML, ArtScroll, paper | MAM, Chabad | [Sefaria](https://www.sefaria.org/Deuteronomy.33.9), [TanakhML](https://www.tanakhml.org/d11.php2xml?sfr=5&prq=33&pnt=tru&acc=tru&dia=tru&enc=heb&xml=fls), [Chabad](https://www.chabad.org/library/bible_cdo/aid/9997/jewish/Chapter-33.htm), ArtScroll `chu-org-5-33.xml`, paper `244.JPG` |

**A kri that a single source marks.** The Reader has none, in line with the other sources. Chabad alone has one at Bereishit 10:19 (וצבוים) and Bamidbar 11:32 (השליו). TanakhML alone has one at Bereishit 49:10 (שילו) and Devarim 13:16 (ההיא). ArtScroll alone has one at Shemot 32:17 (ברעו), Shemot 35:11 (בריחיו), Bamidbar 10:36 (ובנחו) and Devarim 27:10 (מצותיו).

**Row layout against the sofer stencils.** Compared 2026-11-24 with the 36 cm Beit Yosef, Ari and Sephardi stencil PDFs (Sofrut Resources, פרוייקט סופר סופר). Every one of the 242 columns with a readable text layer holds the same letters as the Reader from its first letter to its last, so each column starts and ends at the same place. This was checked on whole-column letter sequences, so a repeated word at a column edge cannot produce a false match. Columns 78, 242 and 243 have no text layer in the PDFs. Inside the columns only about 46% of rows end on the same word (about 76% within one word). The three stencils share one row layout and the Reader has another, which matched the paper tikkun in the few columns looked at. To check by hand, compare any column's row endings in the Reader with the paper tikkun and with a stencil page.

**Shirat HaYam, column 78.** Rambam (Hilchot Sefer Torah 7:10) gives the opening words of the five rows above the song as הבאים, ביבשה, השם, מת, במצרים and of the five rows below it as ותקח, אחריה, סוס, ויצאו, ויבאו. Shulchan Aruch Yoreh De'ah 275:6 (Rema) repeats the list and says a scroll that differs is still kosher. Keset HaSofer 16:1 adds a fully blank row before and after the song. Sources: [Rambam 7:10](https://www.sefaria.org/Mishneh_Torah%2C_Tefillin%2C_Mezuzah_and_the_Torah_Scroll.7.10), [Shulchan Aruch YD 275:6](https://www.sefaria.org/Shulchan_Arukh%2C_Yoreh_De'ah.275.6), [Keset HaSofer 16:1](https://www.sefaria.org/Keset_HaSofer.16.1). The Reader matches the five rows above. Below the song its rows begin ותקח, אחריה, ורכבו, אל, מרתה, because סוס, ויצאו and ויבאו each end the row above. The stencil and the paper tikkun follow the Rambam's five. The Reader also has no blank row before or after the song, so the column has 40 rows against the stencil's 5 + 1 + 30 + 1 + 5 = 42. Still to check: the middle rows of the song against Rambam 8:4, and the left two thirds of `78.JPG`, which is damaged. Fixing this would shift every row below the first blank row, as the book gaps did. No published cue file touches column 78.

**Haazinu, columns 242 and 243.** By the same sources the six rows above the song begin ואעידה, אחרי, הדרך, באחרית, להכעיסו, קהל, and the Reader matches, with a blank row before the song and after it. The five rows below should begin ויבא, לדבר, אשר, הזאת, אשר. The Reader has six rows there, beginning ויבא, העם, הדברים, לבבכם, אשר, התורה. The stencil has the same six, so here the Reader and the stencil agree with each other and differ from the Rambam's list. Inside the song the Reader has the Rambam's 70 rows (8:4) and the same opening word on every row except row 23, which begins ואילים where the Rambam lists בני. The stencil also begins that row with ואילים.

**Nekudot and taamim where editions differ.** 255 word features are in dispute between the Reader and TanakhML, Chabad and ArtScroll. They were checked on 2026-11-24 against Mechon Mamre, Mikraot Gedolot HaKeter, Letteris 1866, Ginsburg 1894, a printed tikkun (HebrewBooks 50656) and Koren readings reported in MAM's notes. The Reader matches MAM in all 255, so these are choices between editions. Counting every edition, the Reader has the majority in 143, another reading in 59, and 53 stay split. Counting printed editions only, the figures are 12, 164 and 79. Every reading is in [disputed-words.csv](research/torah-text-comparison/disputed-words.csv) and the sources and method are in [report.md](research/torah-text-comparison/report.md). The scan readings and Koren attributions in those files were not rechecked. The text basis of the ArtScroll and Chabad editions is also unverified.

The other reading wins under all three ways of counting (all editions, without Mechon Mamre and HaKeter, printed only) in the 32 rows below, which are 28 words. The Reader wins under all three in 8 rows (Bamidbar 24:9, Bamidbar 6:27, Bereishit 26:4, Devarim 12:1, Devarim 17:8, Devarim 17:9, Shemot 15:10, Shemot 5:3). Changing the maqaf at Bereishit 9:24 would shift word positions in the Noach aliyah 6 cue file.

| Verse | Column:row | Reader | Other reading | Votes | Effect | MAM note |
|---|---|---|---|---|---|---|
| Bereishit 1:7 | 1:9 | `הָרָקִ֒יעַ֒` | `הָרָקִיעַ֒` | 2–6 | notation only | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c1v7) |
| Bereishit 2:12 | 2:35 | `וּֽזְהַ֛ב` | `וּֽזֲהַ֛ב` | 2–6 | notation only | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c2v12) |
| Bereishit 2:23 | 3:12 | `לֻֽקְחָה־` | `לֻֽקֳחָה־` | 2–6 | pronunciation | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c2v23) |
| Bereishit 9:24 | 9:42 | `עָֽשָׂה־` | `עָ֥שָׂה` | 2–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c9v24) |
| Bereishit 27:41 | 30:34 | `עַ֨ל־` | `עַל־` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c27v41) |
| Bereishit 27:41 | 30:34 | `הַבְּרָכָ֔ה` | `הַ֨בְּרָכָ֔ה` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c27v41) |
| Bereishit 30:38 | 34:25 | `בְּשִֽׁקְת֣וֹת` | `בְּשִֽׁקֲת֣וֹת` | 2–6 | notation only | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c30v38) |
| Bereishit 41:30 | 48:16 | `שֶׁ֜בַע` | `שֶׁ֨בַע` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c41v30) |
| Bereishit 46:13 | 55:20 | `וּפֻוָ֖ה` | `וּפֻוָּ֖ה` | 2–7 | pronunciation | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A1-Genesis.html#c46v13) |
| Shemot 8:1 | 68:30 | `עַ֨ל־` | `עַל־` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A2-Exodus.html#c8v1) |
| Shemot 8:1 | 68:30 | `הַנְּהָרֹ֔ת` | `הַ֨נְּהָרֹ֔ת` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A2-Exodus.html#c8v1) |
| Shemot 30:32 | 97:41 | `וּ֨בְמַתְכֻּנְתּ֔וֹ` | `וּבְמַ֨תְכֻּנְתּ֔וֹ` | 4–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A2-Exodus.html#c30v32) |
| Vayikra 4:24 | 115:8 | `אֹת֗וֹ` | `אֹת֔וֹ` | 3–6 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A3-Levit.html#c4v24) |
| Vayikra 10:4 | 122:10 | `קִ֞֠רְב֞֠וּ` | `קִ֠רְב֞וּ` | 1–8 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A3-Levit.html#c10v4) |
| Vayikra 25:34 | 144:20 | `וּֽשְׂדֵ֛ה` | `וּֽשֲׂדֵ֛ה` | 3–4 | pronunciation | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A3-Levit.html#c25v34) |
| Bamidbar 11:24 | 166:34 | `מֹשֶׁ֔ה` | `מֹשֶׁ֗ה` | 3–6 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A4-Numbers.html#c11v24) |
| Bamidbar 23:18 | 183:18 | `וּֽשְׁמָ֔ע` | `וּֽשֲׁמָ֔ע` | 3–5 | notation only | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A4-Numbers.html#c23v18) |
| Bamidbar 31:35 | 193:36 | `מִ֨ן־` | `מִן־` | 4–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A4-Numbers.html#c31v35) |
| Bamidbar 35:30 | 199:40 | `כׇּ֨ל־` | `כָּל־` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A4-Numbers.html#c35v30) |
| Bamidbar 35:30 | 199:40 | `מַכֵּה־` | `מַ֨כֵּה־` | 3–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A4-Numbers.html#c35v30) |
| Devarim 5:27 | 209:24 | `וּֽשְׁמָ֔ע` | `וּֽשֲׁמָ֔ע` | 3–5 | notation only | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c5v27) |
| Devarim 11:16 | 216:23 | `פֶּ֥ן` | `פֶּן־` | 4–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c11v16) |
| Devarim 22:3 | 228:22 | `וְכֵ֣ן` | `וְכֵ֨ן` | 4–5 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c22v3) |
| Devarim 22:3 | 228:22 | `תַּעֲשֶׂ֗ה` | `תַּֽעֲשֶׂ֜ה` | 3–6 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c22v3) |
| Devarim 24:13 | 231:23 | `וּבֵֽרְכֶ֑ךָּ` | `וּבֵֽרֲכֶ֑ךָּ` | 2–6 | notation only | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c24v13) |
| Devarim 28:29 | 236:4 | `הַֽעִוֵּר֙` | `הָֽעִוֵּר֙` | 3–6 | pronunciation | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c28v29) |
| Devarim 28:59 | 237:19 | `וׇחֳלָיִ֖ם` | `וָֽחֳלָיִ֥ם` | 3–6 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c28v59) |
| Devarim 28:59 | 237:19 | `רָעִ֥ים` | `רָעִ֖ים` | 3–6 | melody | [note](https://bdenckla.github.io/MAM-basics/MAM-with-doc/A5-Deuter.html#c28v59) |

**Cross-check of 2026-11-29.** Five research passes looked again at the items in this section. Reports and data are in [research/torah-text-comparison/2026-11-29](research/torah-text-comparison/2026-11-29/).

- **נער written for נערה.** Done 2026-11-29. The Torah has 22 such places. Twenty-one are written without ה and Devarim 22:19 is written נערה, and all 22 are read naarah. The kri is now marked in all 21, including Bereishit 24:14, 24:16, 24:28, 24:55, 24:57 and 34:12, where the paper tikkun, Chabad and ArtScroll print it. Leningrad marks this kri in Devarim and leaves it implicit in Bereishit, which is why the sources split.
- **Other kri/ketiv.** Keep Shemot 32:19, Bamidbar 12:3 and Bamidbar 23:13. At Bereishit 13:3 MAM points אהלה with no kri, and Leningrad and Ginsburg have kri אהלו. The paper tikkun confirms the four kri added on 2026-11-24.
- **Bereishit 25:3.** The Aleppo leaf is lost. Zakef katan is in the Leningrad photograph, BHS, MAM, HaKeter and Mechon Mamre. Revia is in Letteris, Ginsburg, ArtScroll, Chabad and the paper tikkun. The choice changes the melody.
- **Shirat HaYam.** The song rows match the Rambam's diagram (8:4) through row 28. The Rambam puts את מי at the start of row 30, and the 42-row models keep it at the end of row 29. The proposed column has blank rows 6 and 37 and rows 38–42 beginning ותקח, אחריה, סוס, ויצאו, ויבאו, for 42 rows. The row-by-row proposal is in `1-shirot-layout/recommended-layout.csv`. On hold at the owner's request (2026-11-29).
- **Haazinu.** Keep columns 242 and 243. The six rows after the song (ויבא, העם, הדברים, לבבכם, אשר, התורה) are recorded by the Ramah and Lonzano and printed in Keset HaSofer's diagram and Tikkun Simanim. Row 23 beginning ואילים belongs to the 70-row practice. The Rambam manuscript and the Aleppo Codex use 67 rows.
- **Row layout.** tikkun.io's first layout file names Tikkun Simanim. The paper tikkun is Tikkun Kor'im HaMeduyak (Ish Matzliach), and all 164 row endings checked on four of its pages match the Reader. Tikkunim and stencils break lines differently, and no source sets one standard.
- **The 32 rows.** The earlier scan readings and Koren attributions were all confirmed. Bereishit 9:24 was the only one where the Reader differed from current MAM, and on 2026-11-29 it was changed to MAM's `עָ֥שָׂה ל֖וֹ` (mercha and no maqaf), the reading of both print scans. The other 27 words match MAM. The Reader leaves out MAM's varika (the small sign marking a sounded sheva) in six of them.
- **Letteris transcription.** The 1866 Letteris print and HebrewBooks 50656 have simple sheva at Bamidbar 23:18 and Devarim 5:27, where the digital Letteris transcription has hataf patah. The earlier vote counts for those two rows gave Letteris the wrong reading.
- **Edition families.** MAM, Breuer, the Jerusalem Crown, Mechon Mamre and HaKeter reconstruct the Aleppo Codex. WLC and TanakhML transcribe the Leningrad Codex and form their own group. Letteris, Ginsburg and Koren follow the received printed text, and Koren matched Heidenheim in all 32 Torah accent differences Schneider examined. Chabad.org's Tanakh is the Judaica Press text. ArtScroll does not name its Hebrew base.

## Size and speed

- Store the Torah text data more compactly (2.27 MB).
- Move the audio out of the repository; it is most of the build output.

## Code health

- `app/reader/reader-runtime.ts` is still about 4,200 lines. The remaining parts share live playback and display state, so split them only as part of redesigning those connections.

## Content and launch

- **Decided 2026-11-29:** the App Store subtitle becomes "Torah reading, word by word" (in `metadata/app-info/en-US.json`). A subtitle can only change with a new app version, so it goes live with v1.2.
