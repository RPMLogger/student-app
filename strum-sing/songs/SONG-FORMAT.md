# Strum & Sing — song file format

A song is one JSON file (`<Song>.strumsing.json`). **Export** saves one and **Import** loads one.
The app keeps songs in the browser's localStorage (`strumSing.v1`). Every device and browser has its own copy,
so a changed file has to be imported again: delete the song in the app, then import the file.
Song files live in `Claude Code Folder/strum-sing-songs/`, which also holds each song's sheet music.

## Song

| Field | Meaning |
|---|---|
| `id`, `title`, `artist` | `id` is any short unique string |
| `tempo` | beats per minute |
| `beats` | 4 = 4/4, 3 = 3/4 (the song's normal bar) |
| `tune`, `capo` | half steps: tuning (0, -1, -2) and capo fret. Chords **and melody** shift by `tune + capo` |
| `pattern` | strum pattern: one 16-character string per bar (1 or 2 bars) |
| `patAcc` | accents in the pattern: one bitmask per pattern bar (bit *x* = slot *x*). Copied into a section's `acc` when the pattern fills its bars |
| `patStc` | staccatos in the pattern, the same way; copied into `stc` |
| `six` | `true` = always show the e/a (16th) columns |
| `melShift` | half steps from the sheet's key to the chords' key (sheet in F, chords in D → `-3`). Only used by `dotPitch` |
| `sections` | list of sections, in play order |
| `official` | the song's official strums, set by **Save strums as official** (`{ beats, sections: [{ id, name, nbars, bars, acc, stc }] }`). **Restore strums…** puts them back. Leave it out of a new file: Import takes the file's own strums as the official ones |

`track` (set by the app, not by hand): the song's backing track. The audio itself stays in the browser (IndexedDB), never in the file.
`{ key, name, start, bpm }` for a plain MP3 (one steady tempo). A **practice track** made by `scripts/strum-prep` adds
`synced: true, vocal: true`: Play then follows the recording's own beat (a band that speeds up and slows down), and the
singer has a separate **Vocal** volume. Make one on the Mac:
`scripts/strum-prep/strum-prep "Song.mp3" "Song.strumsing.json"` (first time: `scripts/strum-prep/setup.sh`), then
**Load track…** and pick the three files it writes (band, vocal, `.sync.json`) together.

**Melody from the sheet, fitted to the recording:** the sheet's notes are the guide (which syllables, in order), the
recording is the boss. `scripts/strum-prep/fit-to-recording "Song.strumsing.json" "Song - practice track" OUT.json`
moves each syllable's start (up to 3 sixteenths), length and pitch to what the singer does; a change is kept only
where it fits the voice at least as well as the sheet. Then run `strum-prep` again with OUT.json.

## Section

| Field | Meaning |
|---|---|
| `name`, `nbars` | name, and the number of bars |
| `chords` | `D \| A \| G G/F# \| ...`, one cell per bar. One chord = whole bar; two = halves; `G . . D` = one per beat; `%` or empty = chord carries on. **Short bar:** start the cell with the time, e.g. `2/4` or `2/4 A7` |
| `bars` | strums, one 16-character string per bar: `D` down, `U` up, `B` bass, `X` chuck, `-` none |
| `acc` | accents: one bitmask per bar (bit *x* = slot *x*) |
| `stc` | staccatos (short, choked strums): one bitmask per bar, like `acc` |
| `lyrics` | one sung line per line; hyphens split syllables (`bet-ter`). Syllables fill the dots in order |
| `place` | hand-placed words per line (`null` = follows the dots) |
| `dots` | sung-note start slots, counted from the section's start (bar × 16 + slot) |
| `dotLen` | `{ "slot": length }`: how long each note is held, in 16ths. Makes the hold shading stop at rests |
| `dotPitch` | `{ "slot": "A4" }`: the melody note, written as on the sheet. One syllable over several notes: `"C5:1 Bb4:1 A4"` (16ths each; the last takes the rest of `dotLen`); the voice glides between them in one breath |

**Slots:** every bar has 16 slots (16ths). In 4/4: 0 = 1, 1 = e, 2 = &, 3 = a, 4 = 2, … 12 = 4. If any strum or dot sits on an odd slot, the whole song shows the 16th grid.

**Short bars (2/4 inside a 4/4 song):** the bar still has 16 slots in the file, but the slots after the short bar's end are not played or drawn. Lengths (`dotLen`) count only played slots, so a note can run across a short bar into the next section.

**Note names:** letter + optional `#`/`b` + octave, treble clef as written (`C4` = middle C). Pitches are stored as on the sheet; `melShift` + `tune` + `capo` give the sounding note.

## In the app

- **Melody** on = sings the real notes (soft "oo") for songs with `dotPitch`; dots without a pitch are silent. The switch and its volume only show for songs that have notes.
- **Reverb** = one room sound on the strums and the melody (`Guitar.reverb`, 0–1); metronome and backing track stay dry.
- **Roll** view: the song slides past a fixed red line. With a melody, notes are bars in a lane under the words (higher = higher note); a slide line joins the notes of one syllable.
- **Clear dots** also clears `dotLen` and `dotPitch`; ⌥-click on a dot removes its length and pitch.
