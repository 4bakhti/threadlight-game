# Threadlight

A cooperative browser game for 2 to 4 players. Each of you is a light, and a thread of light stretches between you when you are close. Catch falling stars with the thread, and paint a picture together, star by star.

**Play:** https://threadlight-game.onrender.com

[![One light cannot catch a falling star alone. Four lights catch them with their threads and paint the Hungarian Parliament](docs/trailer-preview.webp)](https://threadlight-game.onrender.com/trailer.mp4)

**[Watch the trailer](https://threadlight-game.onrender.com/trailer.mp4)** with sound, 48 seconds. The file is [here](client/public/trailer.mp4).

The free server falls asleep when nobody plays. The first visit can then take about a minute.

## How to play

**Players:** 2 to 4. You can also play alone with [bots](#bots).

**Goal:** paint a picture level by level. Every star you catch paints one patch, in the colour that belongs there. You win a level when its piece has no holes, and you win or lose it together.

1. One player presses **Create a room** and becomes the host. The others join with the four-letter code or the invite link.
2. The host picks a picture or uploads a photo, chooses 5, 10 or 20 levels, and easy, medium or hard.
3. Press **Start** and catch stars before dawn comes.

What you need to know:

- **Only the thread catches stars**, so nobody can score alone. Fly close to each other to connect, and do not stretch the thread too far, or it snaps.
- **Big stars** appear with three or more players. Close a triangle of threads around one to paint four patches at once.
- **Shadows** cut the thread and dim your light. When a light goes out, stay next to it for a moment to bring it back. When all lights are out, the level is over.
- **Holes are fine.** After a lost level the host can try again, or move on and fill the holes later.
- **Lost the connection?** Your light stays yours for 30 seconds, and a bot flies it until you are back. The page reconnects by itself, and reloading it works too.
- At the end, everyone can download the picture. The host's browser remembers an unfinished one.

The uploaded photo never leaves the host's browser. Only its coloured dots are sent.

### Controls

| Input                   | What it does                             |
| ----------------------- | ---------------------------------------- |
| **WASD** or **arrows**  | Fly                                      |
| **Mouse** or **finger** | Hold it down where your light should fly |
| **M** or the speaker    | All sound on or off                      |
| **N** or the note       | Only the music on or off                 |

### On a phone

Turn the phone sideways for a bigger field. It is even bigger without the bars of the browser: open the page in Safari or Chrome, choose **Share** or the menu, then **Add to Home Screen**, and start the game from there.

## Bots

Bots fill empty seats, so you can play alone or with a small crew.

1. Create a room. You are the host.
2. Press **Add a bot** next to an empty seat, up to three times. **Remove** clears the seat again.
3. Press **Start**.

A bot sends the same input as a person, through the same server code. Bots help close to you, so you still have to lead. When a friend joins a full crew, a bot gives up its seat.

## Run it on your computer

You need the Node version in `.nvmrc`.

```bash
npm install
npm run dev
```

Then open http://localhost:5173. For a second player, open the invite link in another window.

`npm run check` runs the linter, the type checker and all tests.

## How it is built

TypeScript, [Vite](https://vite.dev) and [Colyseus](https://colyseus.io). The rules are plain functions in `shared/`, the server runs them 30 times per second, and the browser only draws the result and sends input. AI agents write most of the code: [CLAUDE.md](CLAUDE.md) has the rules they follow.

The photo of the Parliament is by Chasingwhereabouts, CC BY-SA 4.0. See [the credits](client/public/pictures/CREDITS.txt). The trailer shows that photo as dots, so the trailer has the same licence. Its music was composed for it.
