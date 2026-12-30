# CODYN Snow Rally

Open Codyn-Snow-Rally.html in a WebGL 2 browser. It runs offline. On phones that preview HTML as a document, serve the HTML from a static web host and open it in a browser.

Auto FX Sequence is the default. The race starts with White Paper and adds one stage every 1.5 seconds. Full Graphics stays on after the label disappears at 24 seconds. Pick any manual style to stop the sequence. Restart resets the automatic sequence. Run node reel.cjs for 576 portrait frames at 24 fps starting at 305 m. Use the snow style menu during play to compare White Paper, Procedural Noise, Normal Maps, Roughness Map, Ambient Occlusion, HDRI Sky, Soft Shadows, Planar Reflection, Subsurface Scattering, Particles, Volumetric Light, Bloom, Motion Blur, Color Grade and Full Graphics. Roughness Map and later modes combine tangent-space normals with linear roughness textures. The tyre grooves are smoother than the surrounding packed snow, and the loose banks have the highest roughness.

Ambient Occlusion and all subsequent modes also shade crevices in the snow using eight-direction horizon samples stored in the red channel of the roughness texture. A separate single-channel atlas estimates ground occlusion near trees, rocks and markers. The game computes these textures once at startup. Each car carries a soft contact patch that follows the road slope.

HDRI Sky and all subsequent modes use [Snowy Field by Andreas Mischok](https://polyhaven.com/a/snowy_field) from Poly Haven (CC0). The offline build includes a tone-mapped 2K panorama, a matching 256 × 128 RGBE light probe and a separate directional sun. On devices without floating-point render targets the panorama remains visible with directional and hemisphere lights. Run `node pack-sky.mjs` to regenerate snowy-field.js from snowy_field_2k.hdr before building.

Soft Shadows and all subsequent modes cast real-time shadows from cars, trees and roadside objects. The shadow camera follows the player in texel-sized steps. The map uses 1024 × 512 pixels in HIGH and 512 × 256 in ECO. AUTO selects between the two based on the rendering scale.

Planar Reflection and later modes use a mirrored camera for the opening inlet and the two long frozen lakes. A single reflection buffer is reused at 448 × 448 or 224 × 224 in ECO. The reflection pass is skipped outside the lake sections and when the lake bounds are outside the camera frustum. The shoreline blends into the level ice, and the road grade eases along the two main lakes.

Subsurface Scattering and later modes approximate light transport through snow. Two 256 × 256 textures store the diffuse response to four light directions. The shader blends them with the current sun direction, shadow visibility and viewing angle. Loose snow spreads light farther than compacted tyre grooves. Snow on rocks uses a simpler edge-lighting approximation. This adds no extra scene render pass.

Particles, Volumetric Light, Bloom, Motion Blur, Color Grade and Full Graphics render falling snow, powder and snow chips together in one GPU draw call. Wheel spray responds to speed, braking, drift, impacts and deep snow. ECO reduces the batch from 1,200 to 505 points. The ice reflection pass excludes these particles.

Volumetric Light, Bloom, Motion Blur, Color Grade and Full Graphics sample the directional shadow map along camera rays up to 60 metres. A screen-space approximation adds light shafts from distant gaps in the trees. The lighting pass runs at one third of each screen dimension with 20 samples per ray, or one fifth with 8 samples in ECO and low-resolution AUTO. The final blend uses full-resolution depth to protect nearby details.

Bloom, Motion Blur, Color Grade and Full Graphics extract bright highlights and red lamps in linear color, blur them at multiple resolutions and blend them before display conversion. ECO and low-resolution AUTO use two levels instead of three. The HUD stays outside the post-processing pipeline.

Motion Blur and later modes approximate camera motion with a depth-scaled radial filter. Speed and steering drive the streaks, with a clear central area for the chase car. ECO uses three samples and the standard pass uses seven. Color Grade and Full Graphics apply a winter contrast curve with cool shadows and warm highlights.

Steer with touch arrows, A/D or arrow keys. Brake with BRAKE, Space or Down. Acceleration is automatic. Avoid deep snow beyond the markers. Pause with Escape or P. The top quality button cycles through AUTO, ECO and HIGH before racing. Best times are stored locally where permitted.

## Development

From this directory run npm ci and node build.cjs. The output is ../Codyn-Snow-Rally.html. Chrome is required for the optional tests. Run node looks.cjs for graphics modes, node test.cjs for viewport checks, node drive.cjs for simulated runs, and node controls.cjs for touch and keyboard checks.
