# What we’re learning from the Word Woods

Readling is a game for a four-year-old who has started phonics at school. The aim is for her to look at an unfamiliar word, work it out and enjoy finding out what it means. One word can be a complete session, on either her colour tablet or the black-and-white Daylight.

## What we want her to be able to do

- See the lowercase `c` in *cat*, say its /k/ sound and try forming it with a stylus or finger. She can move on whenever she’s ready.
- Work from left to right, say the sounds for `c`, `a` and `t`, then join them and say *cat* before revealing the picture.
- Notice what changes when `c` becomes `h` in *hat*. Later, try the same skill with a word she has never collected.
- Come back to a word another day, give it a go from the print alone, then pick its picture from look-alikes. She can ask for a sound when she needs one.

## Why the game works this way

**Start with sounds she knows.** The first collection has 12 words, each with three letters and three sounds. A grown-up can select the sounds covered in class so every new word is within reach. The letter shelf models individual sounds. “Blend with me” plays one continuous, slowed word while the letters light up in order. In a study with beginning readers, children who practised joining sounds continuously were more accurate when decoding unfamiliar letter strings. [Development Matters, literacy guidance](https://www.gov.uk/government/publications/development-matters--2/development-matters#literacy) · [Gonzalez-Frey’s blending study](https://academicworks.cuny.edu/gc_etds/3860/)

**Give her a chance to try, then make help easy.** We considered a three-tap limit for the alphabet. The shelf stays available so she can hear a tricky sound again and carry on. A new word comes back after two minutes. Memory needs two finds and deals up to four cards at a time, with the printed word facing up. “Read with me” says the word and brings that card back in about two minutes. After a wrong picture she hears the slow blend and tries again, so every card ends on the right answer.

**Let the picture show what she read.** The first version asked her to press “I read it”. Young children tend to rate their own work generously, so the card now checks. She reads the print, turns the card and taps its picture from up to three in her album. The other two are look-alikes, such as *cup* and *hat* for *cat*, so the first letter alone cannot settle it. The pictures stay hidden until the card turns, because in small studies a picture shown beside a word got in the way of learning the word. Only her first tap counts. [Van Loon and colleagues on children’s self-evaluations](https://boris.unibe.ch/108586) · [Singh and Solman’s picture-blocking study](https://pmc.ncbi.nlm.nih.gov/articles/PMC1286268)

**Follow the sounds as well as the words.** Each letter-sound keeps its own dates. When her first tap is right with no hints, every sound in that word that was due rests for 1, 3, 7, 14 and eventually 30 days. A wrong picture marks the sounds that differ: tapping *cup* for *cat* marks `a` and `t` and leaves `c` alone. Asking the shelf for a sound in the word marks that sound. Marked sounds return in about two minutes, in the missed word and in a second word that uses them when she has one. When cards are due, the main button offers memory before a new word. One finished round is enough until her next find, and a grown-up can switch this off. In one classroom study, short bursts of phonics spread through the day beat a single longer session. Those intervals are a choice to revisit after we see her play. [Seabrook, Brown and Solity on spaced practice](https://www.gwern.net/docs/spaced-repetition/2005-seabrook.pdf)

**Make the discovery hers.** Her own handwriting goes into the album alongside the illustration. A new word earns five stars, and every third discovery brings a level. She can replay her show with Encore, and a grown-up can mute its music or turn the show off. The story line gives a grown-up an opening for conversation, such as “Where do you think that cat is going?” [What Works Clearinghouse guidance on letters, sounds and shared reading](https://ies.ed.gov/ncee/wwc/PracticeGuide/30)

**Put the detail where she asks for it.** While she’s writing, the button beside the next letter can simply say “Next”. At the end of the word it says “Say my word!” because the task changes. Tapping her stars opens a small panel directly underneath with her badges, words, sounds, memory reads and progress to the next badge. She can look up what she earned even if she missed the badge appearing in the meadow.

**Build the reveal from her own sounds.** When she taps “Reveal my word” the page dims and the stage is empty. Her own handwritten letters land on it one at a time, each with its sound. Then a star strikes the stage, her picture appears and the whole word is spoken. She sees and hears sounds become a word and the word become a thing. The idea comes from a close study of how the game Peggle celebrates a finished level: it announces the win a moment before it happens, and it makes the celebration out of what the player just did.

**Let her build the celebration.** The show starts small: the hush, her letters, the star and one burst. Her first find or memory round earns a choice of two things to add, and every second one after that earns another. The first choice is the rainbow or the music. There are 57 things in all, from more stars and growing flowers to dolphins, marching elephants and three levels of Ember Orca. The dolphins take turns visiting. She can build up a porpoise skip or a skyward vault over three levels, or turn a single glide into a relay of three dolphins. The orca starts with a breath of mist, then learns a banking breach and finally a full flip with a tower of spray. Each choice is a moving picture with its name under it, and one tap adds it and plays it by itself. The one she leaves is offered again next time, and nothing she adds is ever taken away. Her finds join in too: the woodland band carries pictures from her album along the bottom, fireflies can spell her word, and the last firework can take the shape of what she found. A memory round now ends with her show as well, because coming back to practise is where a reason to return helps most.

**Keep it short by taking turns.** Peggle fits twelve events into fifteen seconds because each begins as the last one settles. The show follows that. Things in the sky and on the ground play every time. The visitors and the big finishes take turns, two of each per show, so the line-up changes from one show to the next. Her stars are counted out one by one and fly up to her total. When she earns a stage badge, the show pins it in the meadow.

## What building and testing taught us

- The first narrated words were about 20 dB quieter than the fanfare. Matching their volume mattered as much as choosing the voice. We kept human recordings for the isolated sounds and slow blends. The 12 spoken words, 12 story lines and four prompts are generated once and shipped as MP3s. Public replays use zero ElevenLabs credits.
- She can start reading straight away and her album saves in that browser. After a discovery or a memory round, a grown-up can use “Sign in with Google” to carry it to another tablet. Grown-ups also has that button, and export and import still work. When both tablets have been played on, Firebase sync keeps finds and stickers from both and the most recent practice record for each word and sound. A mistyped address once produced a secure-connection error on the tablet, so we give her a tappable link. [Open Readling](https://readling.me/)
- A Google window that flashed and disappeared on the live game turned out to be a missing authorised domain in Firebase. We added the address the family actually uses, `readling.me`. The end-to-end check was to open the same account on the second tablet and compare its album with the saved copy. Both showed **9 words and 46 stars**.
- The picture check reuses the “Say the word, then turn the card” prompt, so it needed no new recordings. “Tap the picture for your word” appears on screen and is not spoken yet.
- In the early version with 24 things to collect, the starting show ran about five and a half seconds, and about seven with four things. Once all 24 were collected, a normal show ran about 13 to 16 seconds, depending on the visitors, finishes and collection rosette. Playing them all in Grown-ups took about 20 to 21 seconds. The try-out gives the timing for the current mix.
- The choices for her show are not spoken yet either. Each is a moving picture with its name printed under it. Speaking them needs new recordings.
- Peggle lets a drum roll enter alone before its music. We have no roll, so the hush is silent apart from her letter sounds. The fanfare is still the one recording and plays after her word once she has added music.
- Grown-ups has a try-out mode for the show. Any mix of its parts can be ticked and played without changing her show, and it reports how long that show runs, when her picture appears and when each part plays. It is how we find out which parts are worth keeping.
- The show keeps real time on a slow tablet by taking several small steps for each frame it manages to draw. An early version slowed down instead, and its sounds drifted away from its pictures.

## Reading first, December 2026

The stages had started opening faster than the reading behind them. Eight words opened the next stage, so *hummingbird* could arrive before *jam*, and a wrong card in Memory earned the same star as a right one. The celebrations had also grown much faster than the reading.

A stage now asks for more of its words, and for its new sounds to be read on two different days. The easy words she skipped come back as quick wins, with a harder one now and then. The new reward is a book she makes herself. She writes the common words, reads her own finds to fill the gaps and gets a silly picture for it.

Numberling is paused. If it comes back, it should be one game in which she writes the number herself and collects something. Try it with real objects and a cloth first.

## What makes a celebration work in the meadow

**Watch where it takes off and lands.** The outline from the whale footage made it hard to judge the turn of the body during the breach. The reference was still good for timing. In Blender we could watch the same leap from the game camera and a second angle side by side, then render the approved angle to transparent WebP sprite sheets. The orca’s splash can land beside the word and leave the rest of the meadow visible. Silver relay lost its middle take because it looked too much like the first. An extra visitor, a different arc or a full flip gives her a change she can recognise.

**Give the visitors room.** The rabbit was cute on its own and enormous beside *hat*. Flowers need roots in the illustrated grass. The animals need their feet anchored to the bottom of their own scene so they stay on the ground when the page scrolls. Give the elephants and rabbits opposite sides, and check the space below a row of four memory pictures as well as beside a single find. We can enlarge the meadow while keeping a rabbit small and sharp at its native resolution. The placement viewer lets us step through one animation at a time and pause at the widest part of a hop or splash. [Animation viewer](https://readling.me/animation-viewer.html)

**Compare the artwork in the game frame.** Scarlet poppies, moonflowers and sunflowers each have three levels of growth. For the grass at their feet, the four Blender studies are Dewdrop lawn, Honey foxtails, Clover confetti and Bluebell dance. They can play side by side beneath the same flower so we can see whether the grass frames or hides it. We dropped the snail and the rainbow ribbon and slide. The three JavaScript rainbow studies try raindrops, pieces of coloured glass and butterflies gathering into an arch. The grass and rainbow studies did not go into the game. Their pages were cleared out in December 2026 and are still in the project’s history.

## What the iPad photos caught

On 22 November 2026 the landscape iPad photos showed *belt* with the sound shelf open and *stump* after the Skyward vault sticker pick. Every button was visible in both photos. Our earlier checks would pass that screen even with a broad strip of unused space underneath. The memory card stopped at the height of its contents. At these landscape sizes the discovery meadow got 29% of the visible height, up to a ceiling of 215 CSS pixels.

The reading card and meadow now take the height left by the header, shelf, actions and any Google save prompt. Closing the shelf gives the card more room. Landscape puts the word, handwriting and badge beside the meadow. Portrait stacks them underneath and gives the meadow the width of the panel. Here are measurements from a test album on the live game, in CSS pixels, with the save prompt hidden.

| Viewport | *belt* reading card | *stump* celebration meadow | Gap below the activity |
| --- | --- | --- | --- |
| Landscape 1180 × 720, before | 335 × 173 | 543 × 209 | 157 in memory, 162 on discovery |
| Landscape 1180 × 720, after | 507 × 317 | 713 × 404 | 12 on both |
| Portrait 820 × 1080, after | 620 × 619 | 734 × 450 | 12 on both |

The original report came from the family’s iPad. We verified the fix with emulated touch viewports in WebKit and Chromium. A follow-up on the live site covered seven portrait sizes, from 744 to 1024 CSS pixels wide. The controls stayed in view at every size. On the signed-out round-complete screen the Google button had 14 pixels beneath it. Rotating into portrait during an Encore and changing the visible height also resized the drawing surface to the meadow at the tablet’s pixel density.

For future layout changes, measure the card, the meadow and the space below the last visible control. Try the open sound shelf, a long word such as *strawberry*, four memory pictures, and a stage unlock with its badge and save prompt together. That last combination pushed the controls below the screen on a smaller landscape iPad until we compacted the badge panel. The repeatable checks run after `npm run build` with `npm run test:play` for Chromium or `npm run test:play -- --tablet-webkit` for the WebKit tablet checks. [Tablet layout checks](scripts/play-flow.mjs)

## What to watch for in play

One listening goal came directly from trying the game on a tablet. A child should hear the start and release of a consonant clearly enough to recognise it in a word. The original shelf take of `b` lasts 0.24 seconds, with about 0.17 seconds above −45 dB. The source recording contains more of the release. The audio studio opens on both versions and lets a grown-up hear *bug* alongside them. Listen for a clear /b/ and whether the ending adds a distracting “uh”. Which take she recognises more readily is still an open question.

For stories and instructions, listen for a friendly voice at the same tablet volume she uses for letters. A grown-up can try a delivery direction, upload a human take and keep the one that sounds right in the game. Each preview is a listening decision. Collecting stars tells us little about which recording she understood.

Stars tell us she participated. Sound progress in Grown-ups shows, for each sound, how often she read it unaided and where she slipped. A right picture can be a lucky guess about one time in three, so look for a pattern over several days. Memory only uses words from her album, so to see whether the skill carries over, a grown-up can write *sat* on paper once she knows those three sounds and listen to how she works it out. Notice how she takes to memory coming first. If it gets in the way of wanting another word, a grown-up can switch it off. On the Daylight, watch whether she can follow the active letter and see her pen marks in grey. Watch whether the hush before the picture holds her or makes her impatient, and whether she starts hurrying through a word to reach her show. Notice what she chooses to add and whether she looks for it next time. The rainbow and the paint are colour ideas and are the weakest on the Daylight. After the show, notice what she chooses next. Asking for another word, showing someone her writing or happily closing the album are all good ways for a session to end.

## Feature ideas

Each idea keeps its RL number. Give new ideas the next unused number and record when they were added in London time.

### RL-2 · My Stickers

*Added 16 November 2026 at 18:47 GMT*

The game already saves each animation she picks and plays it on its own. I’d call each one a sticker, from the moment she earns it to the next time she wants to see it.

- When a new word or a finished memory round earns her a choice, change **Add to your show** to **Pick a sticker** above the two previews.
- When she chooses one, show its name as it plays. **You picked Fireflies!** appears as the fireflies light up.
- Put a **My Stickers** button inside **My word album**. She can open it between words and tap any sticker she owns to watch it move again.

The picker now says **You earned a sticker!** and shows two moving choices. Her pick plays under its name, and **My Stickers** in the album lets her replay an earlier favourite. If she dismisses the picker, she can still claim that choice from the reward screen. A replay leaves her stars and finds alone.

### RL-3 · Place a sticker on a canvas

*Logged 16 November 2026 at 18:47 GMT · For later*

After choosing a sticker, she could tap the spot on a canvas where she wants it to appear. She already uses that gesture in the Story clearing to place word pictures. For now, choosing who shows up is enough.

### RL-4 · A larger word collection in stages

*Added 16 November 2026 at 18:55 GMT*

Keep the twelve three-letter words as her first collection and grow the vocabulary to at least **360 distinct playable words** (at least 348 new finds) in one TOML catalogue. Unlock later stages as she progresses. One stage might introduce the spelling **sh** in *ship* and *shop*. Another could offer longer words made from sounds she already knows. Adding a word to an unlocked stage should make it available to the game without editing a second word list in code.

Group the words by stage. Each stage needs a number and each entry needs the word itself. The word inherits its stage number from the group. A small excerpt could look like this.

```toml
[[stages]]
number = 1
words = [
  { word = "cat" },
  { word = "dog", theme = "animals", word_type = "noun" },
]

[[stages]]
number = 2
words = [
  { word = "ship", tags = ["sh"] },
  { word = "shop", tags = ["sh"], bonus = true },
]
```

All other fields are optional. Difficulty defaults to normal, tags default to an empty list, and a word counts as core unless its `bonus` flag is true. Theme and word type can stay unset. Leave absent keys out of the TOML and let the game supply those defaults when it reads the file. The loader can ignore unfamiliar keys so new metadata can be added without breaking older versions.

The catalogue now has 400 words across 12 stages. That made a distinction in the lesson important. She writes four letters in *ship*, then blends three sounds. In *cake*, the *a* and *e* light together. Keeping a handwriting trace for each letter and a review date for each sound lets the same word serve both jobs. [Word catalogue](dist/words.toml)

## Dropped ideas

### RL-1 · A celebration she can make her own

*Added 16 November 2026 at 18:34 GMT · Dropped 16 November 2026 at 19:07 GMT*

Her new pick already plays on its own, and visitors and big finishes take turns in her regular shows.

**Original proposal**

The moment I want is “Wow!” followed by “There’s my dolphin!” When she earns a reward, she chooses one of two animations and keeps it. If she picks the dolphin, it gets a whole beat to leap on its own. Then one older favourite joins in, and a big rainbow closes the show. The older pick rotates each time. Even when she’s collected thirty, the show still lasts just a few seconds and she can spot what she added.
