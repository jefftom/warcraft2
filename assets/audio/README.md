# Recorded sound

Everything here was generated with ElevenLabs for this game: the voices with
text-to-speech, the effects and the music from text prompts. No recordings from
other games are included, and the lines are our own.

| File | Holds |
| --- | --- |
| `voice_<faction>_<unit>.mp3` | Every line of one speaker, one after another. The crews of all ships share `sailor`; `champion` and `captain` are the heroes |
| `effects.mp3` | All short effects, and the meadow and sea ambience at the end |
| `music_<track>.mp3` | One track each: title, human, orc, elf, battle, sea, story, victory, defeat |
| `land_<season>.mp3` | The quiet sound of the surroundings in winter and in the wasteland |
| `story/<line>.mp3` | One line of the campaign each, named after its key in `src/campaign/story.js` |

`src/audio-manifest.js` lists where each line and effect starts and how long it
lasts. `tools/audio/cut.py` and `story.py` wrote both the packed files and the
manifest from the raw recordings, which are not in the repository.

`src/audio.js` plays them. Any sound without a recording, or whose file can't
be loaded, falls back to the synthesized version in `src/synth.js`; campaign
lines are then shown as text only.
