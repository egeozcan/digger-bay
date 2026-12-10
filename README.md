# Digger Bay

A third-person construction playground built with Three.js. Drive a yellow excavator, a dump truck, and a bulldozer around a coastal worksite.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. A phone or tablet on the same Wi-Fi can use the network address. The game needs a WebGL 2 browser.

## Play

- **Drive** with the picture joystick, the arrow keys, or WASD. Up goes forward, down backs up, and left or right turns the machine, even while stopped. The chase camera follows the cab around turns. Tapping clear ground also drives there.
- **Switch machines** by tapping a vehicle in the yard, its picture along the bottom, or pressing 1, 2, or 3.
- **Work** with the large yellow button or Space. Each press handles positioning and tool movement. Follow the pictures to dig, load, tip, and spread. The button picks the next machine when needed.
- **Build a project.** Fill a sandpit to make a sandcastle, dig out a spring for a rubber duck, or smooth gravel into three sections of marked road. The yellow button becomes a Next arrow when the project is ready.
- **Pick or replay a level** using its picture in the pause menu. The browser remembers which level to open the next time. Reopening or replaying starts that project from its first task.
- **Free Play** lets you choose where to scoop or dump by driving the excavator or loaded truck before pressing the work button.
- **Pause** with the pause button or Escape. The speaker button remembers the sound setting on this browser.

## Verify and build

```sh
npm test
npm run build
npm run preview
```

The production build lives in `dist/`. Models, scenery, lighting, and sound are generated locally. The interface font is bundled with its license.
