# Readling · The Word Woods

Serve `dist/` with any static web server. Progress, drawings and earned cards are saved in the player's browser. A grown-up can also sign in with Google to keep a copy in their account, once that is set up as described below.

Numberling, the maths game, is paused. Readling no longer links to it. It still opens at `/numberling/` and keeps its own album. Families moving from the original Numberling address can use **My album → Move this album** to transfer a copy. To update the maths game here, copy the Numberling project's `dist/` into `dist/numberling/` before building Readling. Only browser assets belong in that directory.

## The word collection

[`dist/words.toml`](dist/words.toml) is the editable catalogue. The browser, tests, audio studio and publisher all read it. There are 400 words in 12 stages. Find the original twelve to open Stage 2. After that a stage is finished when she has found three fifths of its core words and has read at least three quarters of its new sounds by herself in Memory on two different days. Her next find in that stage then opens the following one. If she never plays Memory, the next stage opens once this one has no core words left. A rewrite, memory round or bonus find does not advance the count. Class sounds apply to every new find.

**Next word!** gives two words in three from the earliest stage that is still short. The third comes from elsewhere: an easier word she passed by, or a stretch from her newest stage. When at least three of her last six Memory cards needed help, she gets only the easier words for a while. If no Tiny Story has opened for ten finds, the words for the next one come first. Bonus words come last. Every open page of the album keeps its own core and bonus buttons, which follow the printed order.

The stages and badges she has earned are saved in her album as `badges`, so changing these rules never takes one away. An album from before this rule keeps everything it had opened, and a stage she was part way through keeps its old goal of eight words. `findNext`, `awardBadges` and `stageProgress` in `dist/game.js` hold the rules.

Each stage has five badges. The first comes with the stage. The next three arrive at each quarter of its goal, and the fifth comes with the find that finishes it. Tap the stars to see the current set, or open an earlier stage in the word album to see its badges. Existing albums earn the matching badges from their saved words.

The stages move from the starter words to **sh**, **ch** and other letter teams, more short vowels, consonant clusters, vowel teams, split vowels, vowels with **r**, and finally words with two beats and compounds. In *ship* she writes four letters while **sh** stays lit as one sound; the blend, reveal and memory schedule use **sh / i / p**. In *cake*, **a** and **e** light together. Each traced letter still has its own handwriting, so old albums and unfinished words need no reset. An old class that had every starter sound selected gets the expanded shelf; a limited class keeps its selected letters.

To add a word, put `{ word = "..." }` in a numbered stage's `words` array. Order within the stage is discovery order. Optional fields are `difficulty` (default `"normal"`), `tags` (default `[]`), `theme`, `word_type`, and `bonus` (default `false`). An absent theme or word type is unset. Unknown fields are ignored by the game. A `tale` adds a story line and its recording. Most words use the spelling rules in `dist/phonics.js`; use `reading` for an exception, e.g. `"b oo:oo-short k"` in *book* or `"c a_e k"` in *cake*. The build rejects duplicate words, invalid readings and missing media.

Each word needs a picture in `dist/assets/words/<word>.webp`, a whole word and a continuous slow blend in `dist/assets/audio/{words,blends}/<word>.mp3`, and sound boundaries in `blends/cues.json`. New woodcut cards have one centred subject per square, forest-green ink on ivory paper, and no printed words or borders. Export a 448 × 448 WebP and set `art = "woodcut"` in `dist/words.toml`. Use the narration command below to make the word, slow blend and highlight timings together.

The 47 isolated sounds stay separate. To rebuild the later classroom extracts, use `python scripts/prepare-word-media.py --audio` with Python 3.11+, NumPy, PocketSphinx and FFmpeg. The optional `--sources` flag also prepares older artwork with Pillow. See [the media credits](dist/assets/audio/CREDITS.txt) for the original sources.

## Writing a new word

Each letter of a new word needs a mark before she can move on. Any line counts, however wobbly. If she taps **Next** on an empty pad, the game shows how the letter is written. When she rewrites a word she already has, she can leave letters as they were.

## Tiny Stories

Each question has three pictures. One is usually something else from the same sentence, and one was never there, so spotting a single word is not enough. Set them in `dist/early-stories.js`.

## Her little book

After every second find or finished memory round she can add a page to her own book. She writes one common word, such as *can* or *the*, then reads three of her finds and picks one for each gap. The picture shows whatever she chose, and the page keeps her handwriting. Pages take turns with stickers and carry on after the stickers run out.

`dist/my-book.js` holds the sentences, the words that suit each gap and the rules for when a page is due. `dist/book-pages.js` draws the pages. Every common word in a sentence needs a recording in `dist/assets/audio/words/`, because **Read with me** plays the page one word at a time.

## Memory stars

Reading a card by herself on the first try earns two stars. With a hint it earns one. A wrong picture earns none, and that card comes back once at the end of the round for one star. The schedule keeps her first answer.

A wrong picture sets back one sound. When the two words differ in several places, that is the sound she has practised least, because one tap cannot show which part she mixed up. A round of four opens with a word she knows well. Then come her latest slip, a word that sounds different from the others and the card that has waited longest.

## Pack a word

The rabbit says a word she has already read by herself, and she builds it in its satchel, with one pocket for each sound. The page never shows the word. Two extra tiles come from sounds in her album. If she packs *chip* for *ship*, she hears *chip* and sees its picture, then only the wrong tile hops out. A first try with every sound in place earns two stars, and a word she mends earns one. It opens from the Memory page once she has read three suitable words by herself, and the first finished Memory round each day leads on to it.

`dist/pack-word.js` picks the words and tiles, and `dist/pack-page.js` draws the satchel. Words start at three sounds and grow to four after four good first tries, then up to six after ten. No extra tile sounds like one she needs, so there is one right answer. Her latest first try at each word is saved as `packs`, apart from her Memory schedule, and listed in **Grown-ups**. It uses the recordings the game already has. Split spellings such as **a_e** in *cake* are left out.

## Recording and checking the game

The public game plays saved recordings. Open **Grown-ups → Audio studio** or `/audio-studio.html` to search and play the library. It opens on the short and full human takes of **b**. The current game take, the audition and the example word have separate play buttons.

For individual letter sounds, choose a pace and use **Generate sound preview**. The studio sends the catalogued phoneme to ElevenLabs Flash v2. Delivery notes are available for narration. A generated letter preview longer than 1.5 seconds is set aside and repeating that request uses the cached result. Both **b** and **d** also have a full human take ready to audition.

The studio uses the same public Site. Sign in with the owner's ChatGPT account to give ElevenLabs a delivery direction or upload audio. **Generate preview** creates a cached draft with the configured voice. **Use in game** switches the public recording. For a slow blend, set the start of each sound after the first in seconds before using the take. **Compare bundled original** can restore the shipped sound. Public game playback and preview replays read audio files.

The Sites Worker reads the runtime secrets `AUDIO_OWNER_EMAIL` and `ELEVENLABS_API_KEY`. The former is the email of the owner reported by Sites. Owner checks use the identity supplied by Sites on each editing request. R2 holds drafts, the active recording for each clip and blend timings. The original library stays in source. The Worker serves the existing URLs, including byte ranges for tablet players. The studio levels uploaded and generated audio before auditioning it. Run `npm run build` to build the Worker from `worker/audio.js` and `dist/`.

Ana Rita narrates Readling, including every tappable word in Tiny Stories, and the Numberling games under `dist/numberling/`. Edit Readling's prompts in `dist/voice-lines.js`, tales in `dist/words.toml` and stories in `dist/adventures.js` or `dist/story-lines.js`. Numberling uses `scripts/numberling-dialogue.mjs` and `dist/numberling/market.js`. To generate changed lines locally, run the following with Node.js and Python 3.11+.

```sh
python -m pip install numpy av pocketsphinx
npm run voices -- --key-file "/path/to/your/local/key-file"
npm test
```

Keep the key outside the repository. You can also set `ELEVENLABS_API_KEY` locally. New takes use ElevenLabs credits. The generator reuses unchanged recordings and caches raw takes under `scripts/.voice-cache-ana-rita` or `READLING_VOICE_CACHE`. It levels each recording, slows each teaching word without changing pitch and aligns the spelling highlights. Check the pronunciation and timing before committing the MP3s, `blends/cues.json` and `scripts/voice-lock.json` together. `npm run voices -- --check` verifies the files offline. Playback, tests and regular builds never call ElevenLabs.

`npm test` checks catalogue defaults, stage gates, reachability of every word, picture and audio coverage, the memory schedule, saved albums, show and studio. After `npm run build`, run `npm run test:play` for the Chromium playthrough. Add `-- --only=book,trail` to run just some of its parts, which can go side by side. Install its browser with `npx playwright-core install chromium` or point `CHROMIUM_PATH` at an installed Chromium executable. The test uses the compiled Worker and local equivalents of its stored pictures.

## Her celebration show

Each new find, finished memory round and packed satchel ends with a show that she builds herself. When she earns a choice, she can pick a sticker. In **My word album → My Stickers**, she can tap any sticker she has picked to replay it, including earlier levels. `MUSINGS.md` explains why the show works the way it does.

- `dist/game.js` holds the list of things she can add, in the order they are offered, as `SHOW`. It also decides when a choice is due and which two things are offered. Her show is saved in her album as `show`, and two tablets keep everything added on either.
- `dist/finale.js` plays her letters, the celebration acts and her stars. When she earns a stage badge, it pins the badge in the meadow. It also draws the small previews on the choices.
- Poppies, moonflowers and sunflowers grow in the illustrated meadow and stay in bloom there after the show. Elephants march along the lower left of the word or memory panel and rabbits hop along the lower right. The parade and ocean visitors take an open side. Visitors sharing a side take turns, with the orca's splash timed to its landing. The animation viewer measures each pose from its meadow, panel or screen. Blender frames keep their native proportions and resolution limits.
- `dist/show-scenes.js` draws the comet, star fountains, fireflies and floating notes. `dist/show-woodland.js` plays the woodland and animal renders and places her finds on the parade plaques. `dist/show-kit.js` holds the colours and shapes they share.
- Rainbow, Double rainbow, Flower fireworks, Paint fireworks and Picture fireworks each have three Blender levels. The original reward counts as level 1. View a row's three levels together at `/new-celebrations.html?family=prism`. Picture fireworks assemble a spark portrait from the current word's artwork.
- Vines, Mushrooms, Bunnies, Elephants and Parade each have three Blender levels in `studies/woodland`. Existing picks retain level 1. The game plays the highest earned take in each family’s existing slot. The parade carries her collected word pictures, and the earned hat follows the animals. Compare the fifteen takes at `/new-celebrations.html?family=woodland`.
- Dolphins share a visitor slot. Regular shows rotate between the highest earned Porpoise skip, Skyward vault and Silver relay. Existing Dolphins picks unlock the first skip. Silver relay progresses straight from Long glide to Pod in flight. The gallery uses stills from the same transparent Blender frames as the game.
- `/new-celebrations.html` compares the three levels of each plant and the ocean animations. Each family can play together or scrub individually. Poppies, moonflowers and sunflowers each unlock through three levels. Each earned family grows its highest level alongside the others. An album with the original Flowers already owns Scarlet poppies level 1. The existing Oak reward plays the mature tree from `studies/flowers/oak.py`.
- The Ember Orca has three levels. The highest earned level plays in a single finale slot. Existing Whale picks count as level 1. `dist/ember-breach.js` plays the transparent Blender plates made by `studies/ember-orca/progression.py`. The orca mesh and the adapted whale rig are both CC0. [Innerscene model](https://www.innerscene.com/tools/library/3d-parts/killer-whale-orca-d98788fe) · [Quaternius rig](https://poly.pizza/m/JGFwp6xWgk)

To add something new, give it an entry in `SHOW`, write its part in one of the two drawing files, and add its name to the right group at the top of `dist/finale.js`. A part is a length in seconds, a drawing order and a `draw` function. Grown-ups has a try-out mode, where any mix of parts can be ticked and played without changing her show, and each part can be watched by itself. It also reports how long the ticked show runs and when each part plays, using `planShow` in `dist/finale.js`.

The show does not play when the device asks for reduced motion. The page then shows the picture, the rainbow she has added and the choices straight away.

### Publishing new celebration artwork

Local previews serve the images from `dist/assets`. On Sites, the Worker reads celebration artwork and later-stage word pictures from the existing R2 bucket, addressed by their SHA-256 hashes. Previously uploaded pictures are reusable across releases. To populate new pictures, generate a random 32-byte hex grant and build with `READLING_ART_VERIFIER` set to the SHA-256 of its UTF-8 hex string and `READLING_ART_UNTIL` set to a near-future Unix timestamp in milliseconds. After deploying, run `node scripts/release-art.mjs` from the published checkout and supply the grant on stdin. It verifies every picture against the live URL. Keep the grant out of source control.

## Saving progress to a Google account

This is on while `dist/cloud-config.js` holds the settings of a Firebase project. It now holds those of the project `readling-6f8ec`. Set `FIREBASE` to `null` there and the game shows no sign-in and fetches nothing from Google.

While it is on, the page that celebrates a finished collection of three words shows one "Sign in with Google" button, and Grown-ups always has it. After a grown-up signs in, the album is kept in one Firestore document for that Google account, at `albums/<user id>`. Each save reads that document first and combines it with the album on the tablet, so two tablets that have both been played on keep every find. Signing out leaves the album on the tablet.

To set it up, in the [Firebase console](https://console.firebase.google.com):

1. Create a project. It does not need Google Analytics.
2. Open Authentication, choose Get started, then enable Google under Sign-in method.
3. Under Authentication, Settings, Authorized domains, add the address the game is served from, without `https://`. `localhost` is already listed.
4. Open Firestore Database and create a database in production mode. On its Rules tab, publish the rules below.
5. In Project settings, under Your apps, add a Web app. Copy its `apiKey`, `authDomain`, `projectId` and `appId` into `dist/cloud-config.js`.
6. Publish the Site.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /albums/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

The values in `dist/cloud-config.js` identify the project and are meant to be public. The rules are what keep each album private to its own account.

The saved document holds the album as text: the words found, the progress of each sound, her handwriting, stars and settings. Firebase Authentication also keeps the Google name, email address and picture address of each grown-up who signs in. Both can be viewed and deleted in the Firebase console. The game has no button for deleting the saved copy.

Google's sign-in window names the project's `firebaseapp.com` address, because the sign-in runs there. The Google libraries are loaded from `gstatic.com` at the version named in `dist/cloud.js`, and only when a sign-in button is on screen or someone has signed in on that device.
