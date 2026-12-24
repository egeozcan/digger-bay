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

## Tablets and installation

The start screen and pause menu have sound and fullscreen controls. Tap the four corners to enter or leave fullscreen. If the browser can't switch directly on an iPad, the button shows how to launch the game without Safari's toolbars.

- **iPad** — In Safari, tap Share, then Add to Home Screen. Check More if you don't see it. Enable Open as Web App if offered, tap Add, and open the new icon.
- **Other devices** — Tap the download button when the browser offers installation, or use its Install app menu.
- **Offline** — Open the production build online first so the game can save all six levels. Installation and offline play need HTTPS or localhost. The development server skips offline caching.

The controls support simultaneous touches. Pinch and double-tap zoom are suppressed during play. If the browser opens the page magnified, pinch inward to fit it again.

On touch devices, the game uses lighter shadows and adjusts the resolution of the 3D yard to keep driving smooth. The controls stay at the screen’s native resolution. Pausing or switching away stops the render loop.

## Play

- **Choose a picture** to start a level. Each visit opens the level picker. The 3D yard loads after you pick.
- **Drive** with the picture joystick, the arrow keys, or WASD. Up goes forward, down backs up, and left or right turns the machine, even while stopped. The chase camera follows the cab around turns. Tapping clear ground also drives there.
- **Steer around obstacles.** The wheels, tracks, blade, forks and load take up space. A glancing bump lets you slide along the obstacle. Back up or keep turning to get clear. The excavator lifts its bucket over parked machines, and the crane carries its bridge above the cabs.
- **Cross the finished bridge** by driving toward either ramp. The machine helps you line up and stay on the deck, even in reverse. You can also tap the deck to drive there.
- **Look around** by dragging the yard with a finger or mouse. Drag sideways to circle the vehicle and down for a higher view. When a new parking ring appears, the camera tilts up to show it alongside your machine and draws closer as you approach. Your chosen angle holds while parked until you drive or the next ring appears.
- **Switch machines** by tapping a vehicle in the yard, choosing its picture along the bottom, or pressing a number from 1 to 5.
- **Hop off and walk** with the walking-figure button or E. The machine stays parked while your builder walks around with the same joystick and keys, and the camera follows close behind. Tap the ground to walk there. Tap a machine to walk over and climb in. Beside a machine, the yellow button says Get in. Choosing a machine picture climbs straight in.
- **Tap Horn** for a short honk. **Tap Beacon** to switch the rotating amber roof light on or off. Each machine keeps its own beacon setting when you switch vehicles.
- **Follow the pointing hand.** Tap the gold vehicle picture. A blue check marks the one you're driving. Tap the big yellow button with the arrow to drive to the parking ring, tap the ring itself, or steer there.
- **Work** when the tool appears on the yellow button. Tap to line up and do the job. Space also operates the yellow button. If you get stuck, the little demonstration plays again.
- **Look for a picture to match.** Once per project, or twice at the Fire Station, your machine waits for you to finish a small job. Find the sandcastle shape, count ducklings, match road paint, pick the bay with the letter on your crate, or match the bridge number to its support. At the Fire Station, find the dump flag with the shape on your truck and count the bricks on the pallet.
- **Tap one of the three pictures** to start the tool. With a keyboard, use Tab and Enter. The yellow button, Space and the pointing hand take a break here. Try as many times as you like. If you miss a count, watch the objects bob one by one and compare them with the dots under the numbers. Pause keeps your puzzle. Replaying a project gives you a different match.
- **Build a project.** Build a sandcastle beside the Ferris wheel at Sunwheel Pier, dig a duck pond at Willow Marsh, or pave a street in Tramway City. Deliver two pallets at Skylark Airport to send a plane on its way, then hoist a bridge beneath the cable cars at Summit Pass. At Maple Hill the whole crew builds a **Fire Station**: the excavator digs the footing and loads the truck, the truck tips the dirt on the driveway, the dozer spreads it and the mixer pours the slab, the forklift brings the bricks for the walls and the crane lowers the roof. Then the door rolls up and the fire engine drives out. The yellow button becomes a Next arrow when the project is ready.
- **Pick or replay a level** using its picture in the pause menu. Reopening or replaying starts that project from its first task. The large play button resumes your current game.
- **Explore** with the star button. Tap an attraction picture to visit it. A horn badge means you can make it react from where you are.
- **Free Play** gives you the whole yard. Scoop wherever the bucket reaches, join cuts into trenches, and empty the bucket to build mounds. Beside an empty truck, the excavator offers **Load**. Drive the truck to your own dump site and spread the sand with the dozer.
- Lift pipe, timber, and crate pallets with the forklift. Swing a bridge span over a trench with the crane or push the striped beach ball around with any machine. Each vehicle keeps its load when you switch.
- **Reset** from the pause menu. The truck with a curved arrow returns the fleet to its parking spots and keeps your earthworks and cargo. The curved arrow on its own restarts the world.
- **Listen** for the bucket scraping sand, wooden pallets settling, or the crane hook catching its load. Each machine has its own motor sound. The speaker button remembers the sound setting on this browser.
- **Pause** with the pause button or Escape. Pausing or leaving the game window quiets the worksite.

## Free Play toys

Tap the little house and truck beside the dinosaur card to open the workshop. Pick either picture there or in the star menu. The yard waits while you play. The back arrow switches workshops. Tap **×** or press Escape to return to your machine with its load intact.

- **Crane Clubhouse** — Tap a duck, mole or rabbit room to stack it. Try four of the same or mix them. Choose a roof, swap it for another or tap any resident to say hello. The wrecking ball knocks everything down. The curved arrow undoes the last piece or brings back the whole building.
- **Roller Prints** — Tap the patterned button beside the horn or above the joystick, then drive, reverse or turn in place to draw. Each machine has a different stamp and remembers its own switch. Cross two patterns to make a fountain and a two-color flower, then honk to bounce the prints. Tap the button again to stop painting.
- **Little Fix-It Garage** — Pick wheels, a tool and a hat for the smiling truck. Tap the truck to try the parts, or choose a fitted part to change it. Tap the checkered flag to drive through the puddle. Try again or invite the next customer.

Parking the fleet keeps the drawings and both workshops. Restarting Free Play or leaving the level clears them.

## Surprises

Three things are hiding in the yard. They take turns, wait for the building work, and rest if nobody answers. Nothing can be lost and there is no clock. Their pictures are also among the Explorer tiles.

- **Dino Dig** — In Free Play, follow the glowing footprints to a bone and dig it up. Five bones fill the skeleton on the board, and then it wakes up. For the last bones, two or three signs pop up: match the shape on the card in the corner. A wrong mound holds something silly. Tap the footprint sign for another dance.
- **Digby the mole** — He waves from his hill in Free Play and when a building job is done. Find him three times: drive to him, chase the running bump, then remember which hill has his hat. Afterwards he rides on the roof of your machine, moves along when you switch, and points at the nearest bone or lantern.
- **Night Shift** — Tap the moon beside the pause button in any level. The sun sets, the machines turn on their lights, and five lanterns fall asleep around the yard. Follow the firefly and wake them. The last one sneaks away twice. When all five are awake, look up. The sun button brings the day back.

## Site outings

Tap the picture beside the pause button or its sign in the world. **Pause** also has a row of pictures for all seven mini-games. Choosing a different site starts that project from the beginning. On the current site, **×** returns you to the same construction step with your cargo intact.

Pick any machine before you start. It drives to the action for you. Tap where the little hand points, press the big yellow button, or use Space. You can **Beep** along the way, take over with the joystick or keys, and tap **Drive** to get back on route. Collect stars and tap **Again** for another round. Each outing remembers your personal best on this browser.

| Destination | Outing |
| --- | --- |
| Sunwheel Pier | In **Midway bell**, hit the spring pad with the excavator bucket or the mallet. Strike when the button glows for more points. The third hit always rings the bell. |
| Willow Marsh | In **Duckling roundup**, whistle for three ducklings and lead them to the nest. Tap them there for a happy hop. They hide in new places on return visits. |
| Tramway City | Race through the stars in **Signal sprint**. Tap **Turbo** or drive over gold arrows to leave a rainbow trail. |
| Skylark Airport | Hitch two carts in **Baggage express** and tow them to the sorting shed. Listen for a note as each of the six suitcases lands on the belt. |
| Summit Pass | In **Skyhook drop**, tap the star to deliver a present. Use the arrows or joystick to line up the hook for extra points. Tap the animals when all three boxes pop open. |
| Maple Hill | In **Fire drill**, drive to each smoking basket and tap **Spray** to put the fire out. Three baskets, against the clock. |
| Free Play | In **Dockside football**, tap the ball for an assisted kick or tap the net to aim. The excavator swings its bucket and the other machines roll into the ball. Score three goals to finish. **Re-serve ball** resets the shot. |

## Verify and build

```sh
npm test
npm run build
npm run preview
```

`scripts/hand-only.mjs` follows the hand in a real browser. At each picture puzzle it checks that the hand disappears, tapping the old button and pressing Space cannot advance the job, and a wrong answer survives pause and resume. It then uses the clue to choose a picture and finishes the build.

Start the dev server and point `PW` at a `playwright-core` install (separate from the game). For example, run `PW=/path/to/playwright-core node scripts/hand-only.mjs --level firehouse`. Add `--misbehave` to also tap random machines and hold the arrow keys, or `--shots dir` to save a picture of every step and puzzle.

Use `--width 390 --height 240` to try a short landscape window. The walkthrough checks that the picture choices stay large enough to tap and clear of the yellow button's location.

With the same Playwright setup, run `PW=/path/to/playwright-core node scripts/free-play.mjs` against the dev server to try the three Free Play toys. An optional first argument selects a different server URL. The walkthrough checks touch targets, keyboard controls, reduced motion, loaded cargo, clocks and resets.

The production build lives in `dist/`. Models, scenery, lighting, and sound are generated locally. The interface fonts are bundled with their licenses. The build generates a versioned offline cache list in `sw.js`.

Pushing to `main` runs the tests, builds the game, and publishes it to GitHub Pages.
