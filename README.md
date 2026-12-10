# Digger Bay

A small third-person construction playground built with Three.js. It opens in the driver's yard with a yellow excavator, a dump truck, and a bulldozer.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. A phone or tablet on the same Wi-Fi can use the network address. The game needs a WebGL 2 browser.

## Play

- **Drive** with the picture joystick, the arrow keys, or WASD. Tapping clear ground drives there.
- **Switch machines** by tapping a vehicle in the yard, its picture along the bottom, or pressing 1, 2, or 3.
- **Work** with the large yellow button or Space. Each press handles positioning and tool movement. Follow the pictures to dig, load, tip, and spread. The button picks the next machine when needed.
- **Choose a work site** by driving the excavator before scooping or driving the loaded truck before tipping. The suggested delivery sites form a strip of compacted ground.
- **Pause** with the pause button or Escape. The speaker button remembers the sound setting on this browser.

## Verify and build

```sh
npm test
npm run build
npm run preview
```

The production build lives in `dist/`. Models, scenery, lighting, and sound are generated locally. The interface font is bundled with its license.
