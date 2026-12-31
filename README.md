# kicking-bicycle

Bicycle Kicks, a street-football game for the browser. Kids play 3v3 or 4v4 on a village green beside a café, and the best goals are overhead kicks.

**Play:** https://dgtechbuilder.github.io/kicking-bicycle/

It is a fan recreation of [Rive's Bicycle Kicks demo](https://bicycle-kicks-e179jl.uat.rive.to/embed.html), rebuilt with new art, code and sound. The original's online mode is not included.

## What's in it

- Two looks: **2D** (painted) and **3D**. Switch on the title screen, with `G`, or by adding `#2d` or `#3d` to the link.
- Quick Play against the computer at three difficulty levels, Local 2P, nine training lessons and Free Practice.
- Day and night, three camera views and slow-motion goal replays.
- Keyboard, touch and gamepad controls. Keys can be changed on the Controls screen.

## Controls

| Key | With the ball | Without it |
| --- | --- | --- |
| Arrows | Move | Move |
| `S` | Pass | Press |
| `W` | Through ball | Slide |
| `D` | Shoot (hold for power) | Poke |
| `A` | Lob | Switch player |
| `Space` | Burst | Burst |

Hold `D` while the ball is in the air for a bicycle kick. A ring closes on the ball as you jump: tap `D` again as it shuts for a **perfect** kick, which is faster and harder to save. Missing the tap costs nothing.

Passes completed in a row add up to 10% shot power and widen the golden zone on the power bar. Losing the ball resets the run.

**Screen effects** in the pause menu turns the camera shake and bright flashes off. It starts off on a device set to reduce motion.

## Run it locally

There is no build step. Serve the folder and open it in a browser:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. Three.js and the fonts load from public CDNs, so you need to be online.

## Code

| File | What it does |
| --- | --- |
| `js/main.js` | Start-up, game loop, cameras, screens |
| `js/match.js` | Match rules, ball physics, computer players |
| `js/train.js` | Training lessons |
| `js/kid.js` | Characters and their animation |
| `js/village.js`, `js/nature.js`, `js/stage.js` | Scenery, grass, trees and lighting |
| `js/paint.js` | The painted 2D version |
| `js/post.js` | Final picture pass: blur, glow, colour |
| `js/ui.js`, `js/input.js`, `js/audio.js`, `js/core.js` | Menus, controls, sound, shared helpers |
