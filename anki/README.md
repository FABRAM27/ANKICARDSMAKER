# Language Learning cards for Anki

**LL1** is for silent theory questions. **LL2** is for vocabulary and examples. Each import row creates one note and one card. Set up the two types once and reuse them for future lessons.

## Update an existing LL2

Replace only the **Front Template** and **Back Template** of LL2. Save and sync Anki, then sync your other devices. Keep LL1, Styling, fonts and existing notes as they are. There is no need to reimport lessons. In the ZIP, open **Copy-and-preview.html**, select **LL2**, and try a language. The code you copy supports every language regardless of the preview selection.

## Set up in Anki Desktop

1. In **Tools → Manage Note Types → Add**, choose **Add: Basic** or clone Basic. Name the new type **LL1**. Repeat for **LL2**. Leave the original Basic type alone.
2. For **each** new type, choose **Fields…**, add an ordinary field named **ID**, then use **Reposition** to put it first. The complete order must be **ID, Front, Back**. Keep Anki’s internal GUID separate.
3. Choose **Cards…**. Keep just one card template and leave **Deck Override** off. Replace the entire contents of each box with the corresponding file below. Keep the script in both LL2 files. Save.
4. In the extracted ZIP, **Copy-and-preview.html** lets you select the type and box, then copy the complete code. Alternatively, open the files in a plain-text editor. Copy source text, including the braces. A browser opening a template file directly may show a blank card.

| Note type | Front Template | Back Template | Styling |
| --- | --- | --- | --- |
| LL1 | [LL1/Front.html](LL1/Front.html) | [LL1/Back.html](LL1/Back.html) | [LL1/Styling.css](LL1/Styling.css) |
| LL2 | [LL2/Front.html](LL2/Front.html) | [LL2/Back.html](LL2/Back.html) | [LL2/Styling.css](LL2/Styling.css) |

**Optional Google Sans.** Close Anki. Copy both `.ttf` files from `media/` directly into the profile’s `collection.media` folder. On Windows, open `%APPDATA%\Anki2`, then your profile. Keep the leading underscores so Check Media retains the files. Reopen Anki and let media sync finish on each device. The templates also accept an installed Google Sans or existing `GoogleFont.ttf`, and use system fonts if needed. The [official fonts](https://github.com/google/fonts/tree/main/ofl/googlesans) include the [OFL license](media/OFL.txt).

## Import each lesson

Use Anki Desktop 2.1.54 or newer. In **File → Import**, select each original UTF-8 file separately. Keep the four header lines. In the preview check **Pipe**, then **1 → ID**, **2 → Front**, **3 → Back**, **4 → Deck**. The fourth column routes cards and stays outside the note.

| File | Type | Allow HTML | Direction or grouping |
| --- | --- | --- | --- |
| Questions.txt | LL1 | On | Sessions, with bold, italic and line breaks |
| Vocabulary.txt | LL2 | Off | Each direction has its own row |
| Examples.txt | LL2 | Off | Sessions, English to Bokmål in lesson 01 |

Choose **Update** for existing notes and **Note type** as match scope across decks. Keep the first field unchanged when correcting a translation. Reimporting updates the matching note and preserves its existing deck and schedule. Never create automatic reverse cards. For a trial, use a separate unsynced profile.

## LL2 languages and flags

Use the tag on each side independently, for example `pl-PL•Dobrze, dziękuję.` or `ar-SA•بِخَيْرٍ، شُكْرًا.` Arabic text flows right to left. Polish uses Poland’s flag. Arabic uses Saudi Arabia’s flag. The short forms `pl` and `ar` also work. Use `en•a flexible bag for carrying things` for US English. It has the same flag and voice preferences as `en-US•a flexible bag for carrying things`. Keep `en-GB` for UK English.

| Language | Field prefix | Language | Field prefix |
| --- | --- | --- | --- |
| Spanish | `es-MX`, `es-ES` | Portuguese | `pt-BR`, `pt-PT` |
| Italian | `it-IT` | French | `fr-FR` |
| English | `en` (US), `en-US`, `en-GB` | German | `de-DE` |
| Norwegian Bokmål | `nb-NO` | Swedish | `sv-SE` |
| Finnish | `fi-FI` | Danish | `da-DK` |
| Icelandic | `is-IS` | Polish | `pl-PL` |
| Russian | `ru-RU` | Mandarin Chinese | `zh-CN` |
| Japanese | `ja-JP` | Korean | `ko-KR` |
| Arabic | `ar-SA` | | |

## Study and sound

LL2 selects the best compatible voice the browser exposes. Natural, neural or explicitly very-high-quality voices come first, then enhanced or high-quality voices, then standard ones. The field’s region breaks ties within each tier. When the AnkiDroid native engine takes over, Android controls the voice for that locale.

- LL1 stays silent. On LL2, write each field as `language-tag•content` using the actual bullet. Either language can come first. The cue plays once, then only the answer plays on reveal if permitted. Anki handles reveal, grading and navigation.
- Tap **Play** beside either row to hear that row again. Tap the square to stop. **Autoplay** off gives tap-only playback. Use this switch even if you already disabled deck audio, since clients may keep that setting private. **Flags** and **Text** start on. Preferences stay on the device when storage permits. A failed playback makes the affected text readable.
- Try Edge on AnkiWeb for Natural voices. Only voices exposed inside the current reviewer can be selected. An online voice can require connectivity and send the spoken text to the device’s speech provider. The cards need no subscription, add-on or API key. If Play stays silent, check the volume and installed voices. A browser’s inventory can differ from Anki Desktop’s.
- On Samsung, open **Settings → General management → Text-to-speech** or search Settings for “Text-to-speech”. Open the preferred engine’s settings, install voice data for the languages you study if available, and listen to its sample. Try a real review in AnkiDroid. Some reviewer versions lack the native speech interface.

**Quick device check.** Try the two vocabulary directions. Expect **I → jeg** and **jeg → I**. Replay each row separately, stop midway and change cards. Check a silent formatted question and a sentence. Try night mode, offline use and Autoplay off. If prefixes remain visible, that reviewer may have blocked the script. See [verification and device limits](VERIFICATION.md).
