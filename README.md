# The coastal wedding invitation

Scene 01 opens with the couple in a white 1965 Ford Mustang convertible arriving on the coastal road. As the couple drive away, the illustration fades into a 3D entrance. Tapping either gold handle opens the doors onto an imagined Sri Lankan lakeside garden in daylight, golden hour or luminous dusk. The invitation for Sithumina and Nethmi appears over the lawn. Scroll through the aisle to reach the open lawn.

## Run locally

Set `VITE_WEDDING_DATE` as `YYYY-MM-DD` and `VITE_WEDDING_START_TIME` and `VITE_WEDDING_END_TIME` as 24-hour `HH:mm` in Sri Lanka time in the local `.env` alongside `package.json`. Set all three variables in the deployment environment before building. Vite includes the schedule in the public site. Missing or invalid values hide the date and countdown section. The end time must follow the start time on the same day.

Set `VITE_RSVP_BRIDE_1`, `VITE_RSVP_BRIDE_2`, `VITE_RSVP_GROOM_1` and `VITE_RSVP_GROOM_2` locally and in the build environment. Replace sample numbers before sharing. These numbers appear publicly on the invitation. Use international format with a leading plus sign. Empty contacts are omitted.

Use Node.js 22.12 or newer with npm. Run these commands from the directory containing this README.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For a production build and local preview, run the following.

```sh
npm run build
npm run preview
```

The build runs TypeScript checking and writes the deployable site to `dist/`. Use `npm run typecheck` to run the checker on its own.

## Project layout

```text
../Wedding-Drive-V4/        Original artwork, reference frames, loader and demo
src/
  App.tsx                   Scene handoff and entrance preload
  main.tsx                  React entry point
  styles.css                Tailwind entry, viewport and control styles
  assets/arrival/           Layered SVG template, coastal backdrop and vehicle artwork
  components/arrival/
    ArrivalScene.tsx        Playback, accessibility and cleanup
    artwork.ts              Resolves artwork URLs and decodes the images
    composeFrame.ts         Responsive composition, wheels, portraits and petals
  config/arrivalConfig.ts   Timing, portrait framing and petals
  assets/entrance/          Materials, lettering and fallback views
  components/entrance/      Three.js doors, garden, camera and invitation
  config/entranceConfig.ts  Camera path, materials, mobile settings and timing
```

The app uses React, React DOM, GSAP, Three.js and React Three Fiber. Vite, its React plugin, TypeScript, React type definitions, Tailwind CSS and its Vite plugin provide the build tooling.

## Adjust the scene

Edit `src/config/arrivalConfig.ts`. The four durations are consecutive, in seconds. Changing one moves subsequent phase boundaries automatically. The defaults are 2.15 seconds for arrival, 2.10 for the pause, 1.90 for departure and 0.55 for the fade.

The same file controls car width as a fraction of viewport width, the tyre contact line on the coastal painting, the petal count and head movement intensity. Short landscape viewports also cap the car height to preserve space above the couple. An intensity of 1 uses the original head angles.

The arrival stage combines the coastal painting with a transparent Mustang illustration. The head, hub and far-side tread clips in stage.svg use the pixel coordinates of mustang.webp. Wheel angle follows horizontal displacement using a 156-unit rolling radius.

## Entrance and garden

Use `portraitLift` and `landscapeLift` to lift the road and vehicle, and `portraitTitleY` to position the arrival title. All three settings are fractions of viewport height. The gold title is positioned separately in `Invitation.ts`. The two lines use outlines from `lettering.json`. After changing the title, refresh the wide and mobile invitation views for all three lighting conditions in `assets/entrance/lanka`.

`architecture.ts` stores the opening, hinges and handle locations in pixels for each villa texture. Update the corresponding measurements whenever changing the image. `sunlight.ts` projects the finish onto the raised panels along the initial camera rays. Both door leaves pivot in 3D. The handle hit targets follow the projected brass pulls. `ambience.ts` adds drifting petal meshes and pollen.

`Terrace.ts` creates a single horizontal stone surface at `door.floorY`. The front paving samples the villa image using the initial camera projection. The terrace beyond the threshold uses world coordinates for the limestone cuts, joint spacing and moving door shadows. The camera lowers smoothly to 1.64 metres above the same surface while moving through the door.

Creative layout for the garden lives in `Garden.ts` and `GardenAisle.ts`. The lawn meets the lake 32 metres past the hinges. Its dappled lighting comes from the grass portion of `meadow.webp`. The turf, terrace and petal path share `door.floorY` so they advance together. The nearby grass uses `turf.webp` for blade detail and the lake retains a subtle ripple shader.

The aisle uses a seeded trail of instanced petals and a transparent atlas of two rose bushes and two glass candle clusters. The `beds` and `lights` rows store metres from the door, then a lateral distance and width for each of the phone and desktop layouts. `onEnterComplete` fires after automatic travel. The title fades by 80% of the garden scroll. The last fifth eases the camera to `terrace.endZ` while the flowers and candles still frame the path. `terrace.scrollScreens` controls the total distance guests can scroll.

The garden uses the guest’s device clock at page load. `gardenTime.ts` selects golden light from 05:30 to 07:00 and from 17:00 to 19:00, daylight from 07:00 to 17:00 and bright pastel dusk overnight. These are fixed local times. The selection stays stable through the opening and scroll. The `lanka` directory contains separate panoramas and phone compositions as well as matching invitation and end frames for fallback mode.

Guests who prefer reduced motion see a stationary arrival, a short door transition and a fixed garden camera. Devices without WebGL use still views of the doors, invitation and lake.

### Image sources

The generated WebP assets are in `src/assets/entrance/`. The following prompts document the camera framing and the portrait variations.

#### Villa source

Landscape 3:2 ultra photoreal professional straight-on architectural photograph of a romantic luxury wedding villa entrance in Italy. A PAIR of elegant closed rectangular double doors in luminous warm ivory, centered and symmetrical. Camera exactly straight-on at center height, parallel verticals, no perspective distortion. Door panels are beautifully restored hand-painted pale creamy white carved timber with delicate gilded neoclassical floral relief, intricate raised mouldings and lightly worn fine gold leaf details. Center hairline straight vertical seam at exactly x=50%. Exactly TWO small ornate polished golden brass downward drop pull handles on fine backplates, one on each door close to the seam at comfortable hand height. No other hardware, no round knockers. BOTH DOORS FORM ONE RECTANGLE with flat straight horizontal top, bottom and sides. The entire rectangular double door opening occupies approximately center 35% of the image WIDTH and 68% of image height, from about y=17% to y=85%, clearly visible on all four edges. Framed with thick molded travertine stone jambs, fluted pilasters, and an elaborate carved limestone lintel across the top. Sumptuous, airy, asymmetrical garden floral garlands of living blush pink and ivory roses, peach sweet peas, hydrangeas, tiny white trailing wisteria and sage greenery grow up along the sides of the door frame and frame the top like a bower, NO flowers hanging over the actual door panels and no obstructions in front of door. Antique stone villa facade and ornate wall sconces lit golden on the outer sides. Little clumps of lit pillar candles of different heights in clear glass hurricanes grouped by the two side columns and lower floral arrangements away from doors. Worn pale limestone terrace floor with a few rose petals and warm reflections at bottom. Front elevation, we see full doorway and space above and below. Luminous gentle golden late afternoon light streams in from the left through nearby trees, gorgeous soft dappled leaf shadows across the carved ivory doors, authentic weathered detail, visible craftsmanship, delicate highlights catching on the gilding, cinematic rich natural tones, warm fresh luminous exposure. Fine art wedding photographer, architectural magazine quality, shot on real camera. No text of any kind, no initials, no people, no signs, no arches on panels, no 3D render, no illustration, no cartoon.

#### Villa desktop extension, `villa-wide.webp`

Please extend this exact architectural photograph horizontally on both the left and right to an extra-wide cinematic 2.4:1 (approximately 2400x1024px) landscape image. Outpaint only the sides, maintain center photograph as precisely as possible in its original proportions with straight vertical directions and straight-on view, keeping the ENTIRE same original image in the central 64 percent width including floor, lintel, both exactly rectangular doors, both sunlit columns, brass handles, roses, candle vases, dappled light, and both sconces. Show slightly more golden stone wall with leafy light spilling over it and leafy trees toward both outer edges. Keep the same realistic photographic style, light and details, no extra doors, no added lanterns or major objects. No writing. Very wide landscape composition.

#### Villa portrait, `villa-portrait.webp`

Create a tall portrait 9:16 photographic alternative composition of the SAME entrance for phones. Keep EXACTLY the same two rectangular ivory and gold doors with the same golden pear shaped brass handles at the seam, same floral arrangements, same carved lintel and stone frame, gorgeous sunbeams through leaves. Camera directly centered and straight-on. Pull back so the whole pair of doors without frame occupies 57% of the image width and about 44% of the height, with the seam at the exact center and handles near y=55%. We need to see the entire floral arch above and at both sides of the doors, decorative stone facade and some tree branches overhead in upper quarter, and more of the warm sunlit stone paving with a few blush petals and candle reflections on the ground below. Keep a beautiful real editorial architectural photograph look. No perspective distortion and no flowers or objects covering the flat rectangular door panels. No people or text.

#### Imagined Sri Lankan lake, `lanka/night-panorama.webp`

Generate a very high resolution panoramic 4K ultra-wide 2.6:1 full bleed professional location photograph, 3840x1472. A luminous, romantic early blue-hour photograph in tropical Sri Lanka. The brief is stunning IMAGINARY contemporary Sri Lankan lakeside scenery, like looking across a broad still lake from a wedding garden on the outskirts of Colombo with a palm-fringed peninsula and the lush hazy foothills of central Sri Lanka in the distance. Use a crisp high-end full frame architectural photography look, tiny resolved details, balanced natural colors, convincing scale and perspective, no vignetting. Absolutely LIGHT, BRIGHT AND AIRY even at blue hour — a luminous dreamy pastel dusk. Pale cornflower blue sky fading to soft apricot peach and bright coral-pink sunset clouds behind the distant blue green misty hills. A delicate small white waxing crescent high in the sky. A loose curved string of small glowing golden naked wedding bulbs dips in from the two top corners across the upper fifth, with just a few graceful backlit coconut palm fronds framing the uppermost corners. The big open central sky is pale, clean and bright.
The lower 34% is ENTIRELY calm open tropical blue water with fine ripples, delightful long soft reflections of pastel sunset clouds, gold and champagne lights on the water right to the bottom edge, NOTHING in the foreground. It must be clear the viewer is looking ACROSS open water at a DISTANT shore. Level waterline. NO GRASS or land on the viewer side.
The far shore traverses the image at two thirds down. Along it small distant clusters of modern premium Sri Lankan tropical modernist architecture surrounded by natural lush green jungle, exuberant tall slender coconut palms, native rain trees and emerald hills. Contemporary elegant low-rise resort pavilions scattered along the shoreline with broad thin flat cantilevered roofs, horizontal white concrete terraces, honey-toned timber screens, warm light behind floor-to-ceiling windows and lots of palms rising between them. One especially beautiful modern minimalist pavilion with long sleek illuminated eaves is slightly LEFT of center amid the trees. A subtle small cluster of contemporary slender glass and white high-rise apartment towers with staggered balconies rises FAR in the distance behind the palm trees a little to the RIGHT of center (60% across). Realistic modern Sri Lankan city skyline visible through gentle atmospheric perspective. Keep the city modest in size, surrounded by tropical nature. A few varied glimmering warm lights between trees reflected in lake, sophisticated premium travel photography. No historic architecture, no colonial buildings, no churches, no French or European buildings, no tiled old houses, no European hills, no shrines, no people, no animals, no boats, no railing, no text, no symbols, no watermark. Avoid dark shadows and black silhouettes, must be a bright luminous scene, detailed and vibrant, never oversaturated, no vector art, no painting or CGI.

#### Golden light and daylight, using the dusk panorama

Edit the reference panoramic Sri Lankan lakeside photo for golden hour with a low round sun just above the mountain ridge on the far left third. Same framing, same very wide panoramic 2.6:1 aspect ratio, keep the same exact geometry and clean crisp realistic photographic detail. A softly luminous apricot sky with little wisps of pale pink and ivory clouds, gorgeous warm side lighting, glints on palm leaves and sun shimmering along the water. Let the white modern pavilions, towers and tropical palms be bathed in soft warm late-afternoon sunlight. The blue-green mountains have soft atmospheric haze. Keep the lighting bright, beautiful, realistic and natural, no dark silhouettes, no oversaturation. Keep blue and gold ripples in the water up to the bottom edge. Wedding bulbs subtly glowing hanging overhead. Remove the moon. No additional items, no text, no people. High resolution professional editorial photography.

Edit the supplied panoramic photograph, maintain the exact same panoramic 2.6:1 dimensions, geometry, beautiful modern Sri Lankan architecture, sky, overhead festoon lighting, trees, lake and reflection positions. Change only time of day: a gloriously bright fresh and clear tropical morning. An airy light cyan-blue sky with soft luminous ivory clouds and pale warm blush highlights near the horizon above the blue-green softly misty distant hills. Crystal clear turquoise-blue lake with streaks of silver sun glints from the left and reflections of the coconut palms and buildings. Lush tropical green palm trees and warm sun caressing the wooden details of the white modern pavilions. Subtle tiny real glass wedding bulbs hanging above in the sun. No more moon or glowing windows or strong lightbulbs in daylight. No words, no people or animals, water along entire bottom edge. Impeccable photographic details, exceptional sharpness, luxury editorial wedding travel photography. Keep the same natural realism. High resolution.

#### Phone composition, `lanka/night-phone.webp`

Produce a SQUARE 1:1 (1254 x 1254 pixels) photographic recomposition of the same Sri Lankan tropical lakeside wedding view for a phone. A NEW SQUARE composition. Don't squeeze or stretch the reference. Natural proportions, exceptional sharp realistic quality and detail. IMPORTANT: show the entirety of the same scene at this new angle. Very similar distant scale to the reference, just with the pavilion and towers closer to center. The near 30% bottom of the square is only calm blue lake water reflecting pink sky and gold lights, no foreground items, no grass. Level waterline 70% down frame. The same flat roof modern glass pavilion and coconut palms across the water toward the left, the SAME distant high-rise towers behind palm trees on the right, and same layered misty green Sri Lankan hills behind. The top 46% pastel bright luminous blue sky with scattered delicate pink-peach sunset clouds, a small crescent moon upper right, golden glowing festoon bulbs forming a gentle low catenary arch spanning the image from left to right 18% from top and natural overhanging coconut palm fronds from upper corners. Bright clear early dusk, radiant soft summer colors, no dark areas. Realistic full-frame travel photography, no text, no people, no graphics. Keep it SQUARE 1:1.

The golden and daylight phone images use the same relighting instructions with a square frame.

#### Terrace finish, `travertine.webp`

Square close-up photograph, flat seamless tileable PBR diffuse texture. Directly overhead orthographic view of ONE broad continuous field of warm ivory beige, pale honey golden Roman limestone travertine used as the paving at an elegant lakeside Italian villa. Full frame natural real-life stone slab with soft clouds of cream, pale caramel and pale biscuit, delicate mineral streaks and some tiny little real stone pores, lightly timeworn honed finish with no cracks. Diffuse constant light. No shadows. No joints, no grid, no objects, no tiles, no edges, no text, no vignette. Extremely realistic. The image covers about 1.8m square.

#### Rose bushes and candles, `aisle-flowers.webp`

An asset sheet of four separate isolated real PHOTOGRAPHIC elements for compositing in a lakeside villa's wedding garden. SQUARE 1:1 transparent PNG, clean alpha. Four equally sized square cells in a precise 2 by 2 grid with NO visible dividing lines, NO background and NO text. Every object fully contained in its own quadrant surrounded by empty transparent space, with a margin between cells. Each object viewed from the front, camera looking down just slightly (12 degrees), same gentle golden-hour low sunlight from upper LEFT, glowing edges, rich natural shadows and tactile photorealism. Very sharp focus, gorgeous real wedding photography. 
TOP LEFT quadrant: a single low spreading garden rose shrub as it would grow directly in the ground, about twice as wide as tall, dense dark olive glossy leaves all the way down to a low broad base, irregular airy silhouette with many small full soft blush pink and cream David Austin roses and buds, tiny sprigs of baby's breath. No vase no pot.
TOP RIGHT quadrant: a different wider slightly asymmetrical and wilder low loose rose bush spreading to the right, with deeper dusty pink, apricot and pale champagne garden roses, sprays of tiny white wildflowers, botanical dark leafy stems, dense green foliage at the bottom, no pot. Both garden bushes are planted in the earth with no visible soil, completely isolated. 
BOTTOM LEFT quadrant: a cluster of three lit ivory pillar candles of different heights inside individual transparent clear cylindrical glass hurricane vases standing next to each other on the ground. Tallest in the center. Bright warm glowing golden flames and the warm side reflection of the setting sun on the rim of each glass, beautiful luminous golden candlelight shining through the wax, warm melted edges, real wax, no decoration. 
BOTTOM RIGHT quadrant: a pair of two more lit ivory candles in clear cylindrical hurricanes, a medium and a smaller candle, one taller on the right, same glow and glass. 
Absolutely isolated on transparent background. No additional items, no floor, no ground texture, no cast shadows outside the objects, no reflections beneath, no frames, no letters, no paintings, no outline, no illustration, no vector, no 3D render.
