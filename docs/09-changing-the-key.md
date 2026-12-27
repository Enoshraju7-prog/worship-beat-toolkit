# Changing the key

You want to sing a song a little higher or lower. The drums can usually stay as they are. This page explains what happens to the rest.

**Want to do it now?** The skill [`remove-voice-track`](../skills/remove-voice-track/SKILL.md) makes a track without the singer, in the original key and in others.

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
| One finished recording | everything in it, also the drums | the drums get soft, the voice can sound strange |
| Drums and music separated | only the music | best for a recording: the drum hits stay sharp |

## Key and speed are two things

Play a recording faster and it gets higher **and** shorter. To change only the key, a program has to change the pitch and keep the length. Every note is multiplied by the same number:

```text
number = 2 ^ (half steps / 12)        1 half step: 1.0595        3 half steps: 1.1892
```

## What to listen for

- **Small steps sound better than big ones.** One or two half steps are usually fine. From about four on, you hear it.
- **Drums:** leave the hits where they are. A pitch shifter makes them soft.
- **Tabla and other tuned drums** ring on a note. That ringing has to move with the music, or it sounds wrong beside the chords.
- **Voices** sound smaller when they go up and darker when they go down.
- **Everybody has to know the new key:** keyboard, guitar and singers.
