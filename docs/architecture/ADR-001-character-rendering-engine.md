# ADR-001: Character Rendering Engine Selection

**Status:** Accepted  
**Date:** 2026-12-23  
**Deciders:** Claude Code (automated analysis)  

## Context

Astheria currently uses Three.js + @pixiv/three-vrm for 3D VRM avatar rendering. This approach has several limitations:

- **Bundle size**: ~2.5MB for Three.js + VRM libraries
- **GPU requirements**: Requires dedicated GPU for smooth performance
- **Mobile performance**: Struggles with VRM models on integrated graphics
- **Broken asset**: The /avatar.vrm file fails to load due to GLB chunk encoding issues
- **Complex workflow**: Requires 3D modeling expertise for character creation

We need a lightweight, performant 2D character system that works well on older hardware and mobile devices.

## Candidate Options

### Option A: Rive

**Repository:** https://github.com/rive-app/rive-react

**Pros:**
- Interactive vector animation with state machines
- Official React runtime available
- Excellent performance characteristics

**Cons:**
- Requires using Rive's authoring tools (separate licensing)
- Exported assets have specific terms for redistribution
- Learning curve for state machine configuration

**License:** Runtime is MIT, but asset license restrictions apply

### Option B: PixiJS

**Repository:** https://github.com/pixijs/pixijs

**Pros:**
- Mature, well-documented 2D rendering engine
- v8 is actively maintained with WebGPU support
- Works on integrated graphics (OpenGL/WebGL)
- Lightweight (~400KB bundle for core)
- Easy to integrate with React using useEffect/useRef

**Cons:**
- Rendering engine only (no built-in character rigging)
- Need to build animation system on top
- Sprite-based workflow requires asset preparation

**License:** MIT (fully redistributable)

### Option C: Live2D Cubism SDK

**References:**
- https://github.com/zeekk0/OpenAmika
- https://www.live2d.com/en/sdk/license/

**Pros:**
- Purpose-built for 2D anime-style characters
- Lip sync support built-in
- Mature ecosystem

**Cons:**
- Cubism SDK has redistribution restrictions
- Model licensing requires attribution and compliance
- Wrapper repositories (OpenAmika) have MIT license but SDK terms vary
- Commercial use may require paid license

**License:** Complex - requires review of SDK redistribution terms

### Option D: Custom Layered 2D Characters with PixiJS

**Description:** Build a custom character system using PixiJS with layered SVG/sprite assets.

**Pros:**
- Full control over animation and state logic
- Lightweight and performant
- No external licensing restrictions
- Original artwork can be created specifically for Astheria

**Cons:**
- Requires designing character assets from scratch
- Need to implement animation blending system

**License:** Fully under project control

## Decision

**Selected Option: Custom Layered 2D Characters with PixiJS (Option D)**

### Rationale

1. **Performance**: PixiJS is significantly lighter than Three.js + VRM, making it suitable for the reference hardware (Intel Core i3-2100, integrated graphics).

2. **Bundle Size**: PixiJS core is ~400KB vs ~2.5MB for Three.js + VRM.

3. **Licensing**: MIT license allows full redistribution under AGPL-3.0. No attribution or commercial restrictions.

4. **Simplicity**: Sprite-based animation is straightforward to implement and debug.

5. **Mobile Support**: WebGL2 works on integrated graphics. WebGPU fallback available in v8.

6. **Control**: Custom implementation gives full control over character behavior and expressions.

### Implementation Plan

1. Install PixiJS v8 via npm
2. Create `src/components/CharacterCanvas.tsx` - React wrapper for PixiJS application
3. Create `src/components/characters/` - Character definition files with state configurations
4. Design and create original 2D character sprites (SVG/sprite sheets)
5. Implement animation controller for state transitions
6. Update `App.tsx` to use 2D character system

## Consequences

### Positive
- Improved performance on all devices
- Reduced bundle size
- Mobile-friendly character presentation
- No VRM loading issues
- Easier to maintain and modify

### Negative
- Need to create original character artwork
- Animation system needs to be built from scratch
- Loss of 3D depth effects

### Neutral
- Existing animation state types can be reused
- Voice integration remains unchanged
- UI structure can be adapted

## Asset Provenance

All character assets will be:
- Created specifically for Astheria by this project
- Licensed under AGPL-3.0-only
- Documented in `docs/legal/CHARACTER_ASSET_PROVENANCE.md`

## References

- PixiJS Documentation: https://pixijs.com/docs/
- Three.js VRM documentation (previous implementation)
- OpenAmika (reference for state machine design)