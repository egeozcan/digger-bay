# Digger Bay

A third-person construction playground built with Three.js. Drive an excavator, dump truck, bulldozer, forklift, or mobile crane across five themed worlds or around the coastal Free Play yard.

[Play Digger Bay](https://egeozcan.github.io/digger-bay/)

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. A phone or tablet on the same Wi-Fi can use the network address. The game needs a WebGL 2 browser.

## Play

- **Drive** with the picture joystick, the arrow keys, or WASD. Up goes forward, down backs up, and left or right turns the machine, even while stopped. The chase camera follows the cab around turns. Tapping clear ground also drives there.
- **Steer around obstacles.** The wheels, tracks, blade, forks and load take up space. A glancing bump lets you slide along the obstacle. Back up or keep turning to get clear. The excavator lifts its bucket over parked machines, and the crane carries its bridge above the cabs.
- **Cross the finished bridge** by driving toward either ramp. The machine helps you line up and stay on the deck, even in reverse. You can also tap the deck to drive there.
- **Look around** by dragging the yard with a finger or mouse. Drag sideways to circle the vehicle and down for a higher view. When a new parking ring appears, the camera tilts up to show it alongside your machine and draws closer as you approach. Your chosen angle holds while parked until you drive or the next ring appears.
- **Switch machines** by tapping a vehicle in the yard, choosing its picture along the bottom, or pressing a number from 1 to 5.
- **Tap Horn** for a short honk. **Tap Beacon** to switch the rotating amber roof light on or off. Each machine keeps its own beacon setting when you switch vehicles.
- **Watch the task preview** to see the machine and tool in action. Choose its picture, then follow the translucent arrow to the parking ring. You can steer there or tap the ring to drive to it.
- **Work** when the yellow button lights up. Tap it or press Space and the machine lines up its tool for the job. If you get stuck, the preview plays again and the matching vehicle picture lights up.
- **Build a project.** Build a sandcastle beside the Ferris wheel at Sunwheel Pier, dig a duck pond at Willow Marsh, or pave a street in Tramway City. Deliver two pallets at Skylark Airport to send a plane on its way, then hoist a bridge beneath the cable cars at Summit Pass. The yellow button becomes a Next arrow when the project is ready.
- **Pick or replay a level** using its picture in the pause menu. The browser remembers which level to open the next time. Reopening or replaying starts that project from its first task.
- **Free Play** gives you the whole yard. Scoop wherever the bucket reaches, join cuts into trenches, and empty the bucket to build mounds. Beside an empty truck, the excavator offers **Load**. Drive the truck to your own dump site and spread the sand with the dozer.
- Lift pipe, timber, and crate pallets with the forklift. Swing a bridge span over a trench with the crane or push the striped beach ball around with any machine. Each vehicle keeps its load when you switch.
- **Reset** beside Horn returns the fleet to its parking spots and keeps your earthworks and cargo. **Reset world** in the pause menu starts the current yard over.
- **Listen** for the bucket scraping sand, wooden pallets settling, or the crane hook catching its load. Each machine has its own motor sound. The speaker button remembers the sound setting on this browser.
- **Pause** with the pause button or Escape. Pausing or leaving the game window quiets the worksite.

## Site outings

Tap the outing beside the sound button or its sign in the world. **Pause** also has a row of pictures for all six mini-games. Choosing a different site starts that project from the beginning. On the current site, **×** returns you to the same construction step with your cargo intact.

Pick any machine before you start. It drives to the action for you. Tap where the little hand points, press the big yellow button, or use Space. You can **Beep** along the way, take over with the joystick or keys, and tap **Drive** to get back on route. Collect stars and tap **Again** for another round. Each outing remembers your personal best on this browser.

| Destination | Outing |
| --- | --- |
| Sunwheel Pier | In **Midway bell**, hit the spring pad with the excavator bucket or the mallet. Strike when the button glows for more points. The third hit always rings the bell. |
| Willow Marsh | In **Duckling roundup**, whistle for three ducklings and lead them to the nest. Tap them there for a happy hop. They hide in new places on return visits. |
| Tramway City | Race through the stars in **Signal sprint**. Tap **Turbo** or drive over gold arrows to leave a rainbow trail. |
| Skylark Airport | Hitch two carts in **Baggage express** and tow them to the sorting shed. Listen for a note as each of the six suitcases lands on the belt. |
| Summit Pass | In **Skyhook drop**, tap the star to deliver a present. Use the arrows or joystick to line up the hook for extra points. Tap the animals when all three boxes pop open. |
| Free Play | In **Dockside football**, tap the ball for an assisted kick or tap the net to aim. The excavator swings its bucket and the other machines roll into the ball. Score three goals to finish. **Re-serve ball** resets the shot. |

## Verify and build

```sh
npm test
npm run build
npm run preview
```

The production build lives in `dist/`. Models, scenery, lighting, and sound are generated locally. The interface font is bundled with its license.

Pushing to `main` runs the tests, builds the game, and publishes it to GitHub Pages.
