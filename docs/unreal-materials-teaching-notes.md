# Unreal Materials Lab · teaching notes

In `labs/unreal-materials/`. Six stages, 21 steps, in English, Catalan and Spanish. Interface names are those of Unreal Engine 5.8.

## Files

- `graph.js`: node types, pins, links, `compile()` (graph → GLSL plus compile errors), `probe()` (value that reaches a pin, used by the checks), Substrate conversion.
- `stages.js`: trilingual texts, start states, checks and solutions. `textures.js`: textures painted in the browser. `preview.js`: viewport. `app.js`: interface.
- Tests: `tests/unreal-materials.test.mjs`.

## Ideas to insist on

1. **Color or data?** sRGB on for Base Color and emissive color; off for roughness, metallic, AO, masks, height and normal. The file is not edited: Unreal is told how to read it. 0.50 read as sRGB reaches the shader as 0.21. Alpha is always linear.
2. **Texture and node must agree.** Changing the texture later leaves the old Sampler Type in the node and the material stops compiling.
3. **Blender bakes OpenGL normals; Unreal expects DirectX.** Flip Green Channel.
4. **An instance does not compile; a static switch does.** Only ticked parameters are the instance's own.
5. **Opaque, Masked, Translucent**, in that order of preference.
6. **Glass is reflections first**, then Fresnel, refraction and tint.

## What is simplified

- The viewport is three.js with one light and a studio environment, not Lumen. Refraction shifts the image behind the object in screen space, as Unreal's does, but the strength is tuned for this scene. Translucent objects do not see each other when they refract.
- Shader Complexity uses teaching costs per layer; it does not count instructions.
- Applying a material compiles instantly, and "Shaders in use" counts only static-switch combinations. A real project multiplies them by platform, vertex factory and lighting features.
- The messages for Thin Translucent are the lab's own wording. The Sampler Type message follows Unreal's.
- Substrate shows only the conversion of an opaque material. In Unreal the conversion is permanent; here Ctrl+Z undoes it.

## Sources

- [Material Instances](https://dev.epicgames.com/documentation/en-us/unreal-engine/instanced-materials-in-unreal-engine)
- [Texture masks and sRGB](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-texture-masks-in-unreal-engine)
- [Transparency](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-transparency-in-unreal-engine-materials)
- [Refraction](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-refraction-in-unreal-engine)
- [Lit translucency](https://dev.epicgames.com/documentation/en-us/unreal-engine/lit-translucency-in-unreal-engine)
- [Substrate overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-substrate-materials-in-unreal-engine)
