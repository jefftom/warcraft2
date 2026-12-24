# Recorded sound

Everything here was generated with ElevenLabs for this game: unit voices and
the heralds with text-to-speech, the effects and the music from text prompts.
No recordings from other games are included, and the lines are our own.

| File | Holds |
| --- | --- |
| `voice_<faction>_<unit>.mp3` | Every line of one speaker, one after another |
| `effects.mp3` | All short effects, and the meadow ambience at the end |
| `music_<track>.mp3` | One track each: title, human, orc, battle, victory, defeat |

`src/audio-manifest.js` lists where each line and effect starts and how long it
lasts. `tools/audio/cut.py` wrote both the packed files and the manifest from
the raw recordings, which are not in the repository.

`src/audio.js` plays them. Any sound without a recording, or whose file can't
be loaded, falls back to the synthesized version in `src/synth.js`.
