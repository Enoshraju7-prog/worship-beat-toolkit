# Changing the key

You want to sing a song a little higher or lower. The drum pads fit every key, so they stay as they are. This page explains what happens to the music.

**Want to do it now?** On the website choose **Music without the voice**. Under the finished song you find **Transpose − +**. Every tap moves the music by one half step, up to
six each way, and your phone makes a new MP3 in seconds. All about it: [music without the voice](10-music-without-the-voice.md).

## Which key fits me?

1. Sing the **highest line** of the song over the music.
2. Too high? Tap **−** once and try again. Too low? Tap **+**.
3. Stop when the highest line is easy and you can still sing the lowest one.
4. Write the number down, for example *−2*. For the same recording it is always the same.

Men and women often need different keys for the same song, and then the step can be bigger than three. Listen if you still like the sound.

## What a new key is

A melody lives from the **distance** between its notes. Move every note by the same distance and everybody still knows the song.

The smallest step on a piano is a *half step*. The chord E major has the notes **E, G♯, B**. One half step up they become **F, A, C**: F major.

| | Original in E | 1 half step up: F | 3 half steps up: G |
| --- | --- | --- | --- |
| First chord | E | F | G |
| Second chord | G♯m | Am | Bm |
| Third chord | C♯m | Dm | Em |
| Fourth chord | B | C | D |

A minor chord stays minor. If a musician says "one up", ask whether a half step or a whole step is meant.

## Three ways to do it

| You have | What moves | How it sounds |
| --- | --- | --- |
| A keyboard with a *Transpose* button | the notes it plays | clean, because the keyboard makes every note new |
| One finished recording. **The website does this**, with the voice already out | everything in it, also the drums | good for small steps. One or two half steps take at most 1 decibel off the drum hits, five up to 3.5 |
| Drums and music separated, as in the skill [`remove-voice-track`](../skills/remove-voice-track/SKILL.md) | only the music | the drum hits stay as they were. It needs a computer and more time |

## Key and speed are two things

Play a recording faster and it gets higher **and** shorter. To change only the key, a program has to change the pitch and keep the length. Every note is multiplied by the same number:

```text
number = 2 ^ (half steps / 12)        1 half step: 1.0595        3 half steps: 1.1892
```

Our page does it in two steps: it makes the song longer without touching the notes, and then plays it faster by the same number. The length is the old one again, and the notes are higher.

## What to listen for

- **Small steps sound better than big ones.** One or two half steps are usually fine. From about four on, you hear it.
- **Drums:** they are the first thing that changes. Listen to the kick and the snare.
- **Tabla and other tuned drums** ring on a note. That ringing has to move with the music, or it sounds wrong beside the chords.
- **Voices** sound smaller when they go up and darker when they go down. That is one more reason to take the voice out first.
- **Everybody has to know the new key:** keyboard, guitar and singers.
