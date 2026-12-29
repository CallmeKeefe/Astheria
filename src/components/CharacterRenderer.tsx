import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { AnimationStateName } from '../services/animation/AnimationState';
import type { CharacterConfig } from '../types/character';
import { getExpressionPreset, calculateMouthPath, calculatePupilPosition, calculateEyebrowPoints } from '../services/character/CharacterService';

export interface CharacterRendererProps {
  characterId: string;
  state: AnimationStateName;
  size?: 'small' | 'medium' | 'large' | 'stage';
  className?: string;
  onInteraction?: () => void;
  mouthOpen?: number; // Direct control from audio analysis (0-1)
}

// Character configurations - matches UI companion catalog
const CHARACTER_CONFIGS: Record<string, CharacterConfig> = {
  astra: {
    id: 'astra',
    name: 'Astra',
    role: 'Strategic Tutor',
    svgUrl: '/assets/characters/astra.svg',
    palette: {
      primary: '#7c3aed',
      secondary: '#1e3a8a',
      accent: '#93c5fd',
      highlight: '#ffffff',
    },
    animations: {
      idle: { blink: true, blinkInterval: 4000, idleMotion: true },
      listening: { blink: true, blinkInterval: 3000, idleMotion: true },
      thinking: { blink: true, blinkInterval: 5000, idleMotion: true },
      speaking: { blink: false, idleMotion: true },
      happy: { blink: true, blinkInterval: 3500, idleMotion: true, expression: 'smile' },
      confused: { blink: true, blinkInterval: 4500, idleMotion: true, expression: 'furrow' },
      surprised: { blink: false, idleMotion: false, expression: 'wide' },
    },
  },
  mira: {
    id: 'mira',
    name: 'Mira',
    role: 'Language Coach',
    svgUrl: '/assets/characters/mira.svg',
    palette: {
      primary: '#ea580c',
      secondary: '#fffdf8',
      accent: '#67e8f9',
      highlight: '#ffffff',
    },
    animations: {
      idle: { blink: true, blinkInterval: 3500, idleMotion: true },
      listening: { blink: true, blinkInterval: 2800, idleMotion: true },
      thinking: { blink: true, blinkInterval: 4500, idleMotion: true },
      speaking: { blink: false, idleMotion: true },
      happy: { blink: true, blinkInterval: 3000, idleMotion: true, expression: 'smile' },
      confused: { blink: true, blinkInterval: 5000, idleMotion: true, expression: 'furrow' },
      surprised: { blink: false, idleMotion: false, expression: 'wide' },
    },
  },
};

// Default character config
const DEFAULT_CONFIG = CHARACTER_CONFIGS.astra;

export const CharacterRenderer: React.FC<CharacterRendererProps> = ({
  characterId,
  state,
  size = 'medium',
  className = '',
  onInteraction,
  mouthOpen: externalMouthOpen,
}) => {
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<number>(0);
  const idleMotionPhaseRef = useRef<number>(0);

  // State for mouth animation
  const [mouthOpen, setMouthOpen] = useState<number>(0);

  // Blink state - controlled by animation loop
  const [isBlinking, setIsBlinking] = useState<boolean>(false);
  const blinkProgressRef = useRef<number>(0);
  const lastBlinkTimeRef = useRef<number>(0);

  // Memoize character config
  const characterConfig = useMemo(() => {
    return CHARACTER_CONFIGS[characterId] || DEFAULT_CONFIG;
  }, [characterId]);

  const expressionClass = useMemo(() => {
    const stateStr = state.toString();
    return stateStr.toLowerCase().replace(/_/g, '-');
  }, [state]);

  const preset = useMemo(() => getExpressionPreset(state), [state]);

  // Fetch SVG content
  useEffect(() => {
    if (!characterConfig.svgUrl) {
      setLoaded(true);
      return;
    }

    let isMounted = true;
    fetch(characterConfig.svgUrl)
      .then((res) => res.text())
      .then((text) => {
        if (isMounted) {
          setSvgContent(text);
          setLoaded(true);
        }
      })
      .catch((err) => {
        console.error('Failed to load character SVG:', err);
        if (isMounted) setLoaded(true);
      });

    return () => {
      isMounted = false;
    };
  }, [characterConfig.svgUrl]);

  // Compute blink config outside of animation loop
  const blinkConfig = useMemo(() => {
    const stateConfig = characterConfig.animations?.[state];
    return {
      blinkInterval: stateConfig?.blinkInterval || 4000,
      allowBlink: stateConfig?.blink !== false,
    };
  }, [characterConfig, state]);

  // Animation loop for continuous animation
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let animationFrameId: number;
    let lastTime = performance.now();

    const animate = (currentTime: number) => {
      const deltaTime = currentTime - lastTime;
      lastTime = currentTime;
      timeRef.current += deltaTime;

      // Continuous idle motion: breathing and subtle movement runs across all states
      // Surprised: no idle motion, Speaking/Thinking: reduced, others: full
      const idleMultiplier = state === AnimationStateName.Surprised ? 0 :
                            state === AnimationStateName.Thinking ? 0.5 : 1.0;
      idleMotionPhaseRef.current += deltaTime * 0.001 * 0.3 * idleMultiplier;

      // Blinking logic - randomized timing
      if (blinkConfig.allowBlink) {
        // Calculate time since last blink
        const timeSinceLastBlink = currentTime - lastBlinkTimeRef.current;

        // Randomize next blink between 80% and 120% of interval
        const nextBlinkInterval = blinkConfig.blinkInterval * (0.8 + Math.random() * 0.4);

        if (timeSinceLastBlink > nextBlinkInterval && !isBlinking) {
          // Start blink sequence: open -> closed -> open
          setIsBlinking(true);
          blinkProgressRef.current = 0;
        }

        if (isBlinking) {
          blinkProgressRef.current += deltaTime / 150; // Blink lasts ~150ms total (75ms closed)
          if (blinkProgressRef.current >= 1) {
            setIsBlinking(false);
            lastBlinkTimeRef.current = currentTime;
            blinkProgressRef.current = 0;
          }
        }
      }

      // Handle mouth opening from external control
      if (externalMouthOpen !== undefined) {
        setMouthOpen(externalMouthOpen);
      } else if (state === AnimationStateName.Speaking) {
        // State-based mouth opening for speaking - override to active
        setMouthOpen(0.5);
      } else {
        setMouthOpen(0);
      }

      // Update SVG elements
      updateSvgElements();

      animationFrameId = requestAnimationFrame(animate);
    };

    if (document.visibilityState === 'visible') {
      animationFrameId = requestAnimationFrame(animate);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId);
        }
      } else {
        if (!animationFrameId) {
          lastTime = performance.now();
          animationFrameId = requestAnimationFrame(animate);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [state, externalMouthOpen, blinkConfig, isBlinking]);

  // Update SVG elements
  const updateSvgElements = useCallback(() => {
    if (!svgContainerRef.current || !svgContent) return;

    const svgElement = svgContainerRef.current.querySelector('svg');
    if (!svgElement) return;

    // === BLINKING ===
    // Blink cycle: 0-0.5 = closing, 0.5-0.75 = closed, 0.75-1 = opening
    let eyeScaleY = 1;
    let eyeOpacity = 1;
    if (isBlinking && blinkProgressRef.current > 0 && blinkProgressRef.current < 1) {
      if (blinkProgressRef.current < 0.5) {
        // Closing (0-0.5)
        eyeScaleY = 1 - blinkProgressRef.current * 2;
      } else if (blinkProgressRef.current < 0.75) {
        // Closed (0.5-0.75)
        eyeScaleY = 0;
        eyeOpacity = 0.3;
      } else {
        // Opening (0.75-1)
        const openProgress = (blinkProgressRef.current - 0.75) * 4;
        eyeScaleY = openProgress;
      }
    }

    // === PUPIL POSITION ===
    // Natural gaze: subtle idle movement when not speaking
    let gazeOffsetX = 0;
    if (state === AnimationStateName.Thinking) {
      gazeOffsetX = -0.2;
    } else if (state === AnimationStateName.Listening) {
      gazeOffsetX = 0.1;
    } else if (state === AnimationStateName.Idle) {
      // Subtle random gaze movement for natural behavior
      const gazeOffset = Math.sin(idleMotionPhaseRef.current) * 0.3;
      gazeOffsetX = gazeOffset;
    }
    // Speaking: gaze returns to center (mouth is active)

    // Update pupils with gaze variation and blinking
    const leftPupil = svgElement.querySelector('#left-pupil');
    const rightPupil = svgElement.querySelector('#right-pupil');
    if (leftPupil && rightPupil) {
      // Hide pupils during blink by scaling
      leftPupil.setAttribute('opacity', eyeOpacity.toString());
      rightPupil.setAttribute('opacity', eyeOpacity.toString());
      if (eyeOpacity < 1) {
        leftPupil.setAttribute('transform', `scaleY(${eyeScaleY})`);
        rightPupil.setAttribute('transform', `scaleY(${eyeScaleY})`);
      } else {
        leftPupil.removeAttribute('transform');
        rightPupil.removeAttribute('transform');
      }

      const leftPos = calculatePupilPosition(110, 78, preset.pupilOffset + gazeOffsetX, 0);
      const rightPos = calculatePupilPosition(146, 78, preset.pupilOffset + gazeOffsetX, 0);
      leftPupil.setAttribute('cx', leftPos.cx.toString());
      leftPupil.setAttribute('cy', leftPos.cy.toString());
      rightPupil.setAttribute('cx', rightPos.cx.toString());
      rightPupil.setAttribute('cy', rightPos.cy.toString());
    }

    // === MOUTH ===
    // Update mouth path based on state and speaking status
    const mouthPath = svgElement.querySelector('#mouth');
    if (mouthPath) {
      const smileAmount = state === AnimationStateName.Happy ? 0.8 : 0;
      const furrowAmount = state === AnimationStateName.Confused ? 0.7 : 0;
      const newPath = calculateMouthPath(state, mouthOpen, smileAmount, furrowAmount);
      mouthPath.setAttribute('d', newPath);
    }

    // === EYEBROWS ===
    // Thinking: eyebrows move subtly
    let browCurve = preset.browCurve;
    if (state === AnimationStateName.Thinking) {
      browCurve = -0.5;
    } else if (state === AnimationStateName.Confused) {
      browCurve = -0.3;
    } else if (state === AnimationStateName.Happy) {
      browCurve = 0.2;
    } else if (state === AnimationStateName.Surprised) {
      browCurve = 0.5;
    }

    const leftEyebrow = svgElement.querySelector('#left-eyebrow');
    const rightEyebrow = svgElement.querySelector('#right-eyebrow');
    if (leftEyebrow && rightEyebrow) {
      leftEyebrow.setAttribute('d', calculateEyebrowPoints(110, browCurve));
      rightEyebrow.setAttribute('d', calculateEyebrowPoints(146, browCurve));
    }

    // === REAL BREATHING ANIMATION ===
    // Breathing is a real transformation of body (scaleY) and head (translateY + rotation)
    const breathingPhase = Math.sin(idleMotionPhaseRef.current);

    // Body container: breathe via scaleY (±2% height change)
    const bodyContainer = svgElement.querySelector('#body-container');
    if (bodyContainer) {
      const breathScale = 1 + (breathingPhase * 0.015); // ±1.5% scale
      bodyContainer.setAttribute('transform', `scale(1, ${breathScale})`);
    }

    // Head container: breathe via translateY and subtle rotation
    // Head bobbing (1px), nodding (0.5deg), and tilt for natural movement
    const headContainer = svgElement.querySelector('#head-container');
    if (headContainer) {
      const headBob = breathingPhase * 1; // ±1px vertical
      const headNod = Math.sin(idleMotionPhaseRef.current * 0.7) * 0.5; // subtle nod (0.5deg)
      const headTilt = Math.cos(idleMotionPhaseRef.current * 0.5) * 0.3; // subtle tilt
      headContainer.setAttribute('transform', `translate(0, ${headBob}) rotate(${headTilt}, 128, 80) rotate(-${headNod}, 128, 80)`);
    }

    // Eye highlights - subtle accent to breathing (maintains sense of life)
    const leftHighlight = svgElement.querySelector('#eye-highlight-l');
    const rightHighlight = svgElement.querySelector('#eye-highlight-r');
    if (leftHighlight && rightHighlight) {
      const highlightOffset = breathingPhase * 0.8; // Slightly more pronounced
      leftHighlight.setAttribute('cy', (74 + highlightOffset).toString());
      rightHighlight.setAttribute('cy', (74 + highlightOffset).toString());
    }

    // Apply state-based CSS class for filter effects
    const characterGroup = svgElement.closest('#astra-character, #mira-character');
    if (characterGroup) {
      const currentClasses = Array.from(characterGroup.classList);
      const stateClasses = currentClasses.filter(c =>
        c.startsWith('state-')
      );
      characterGroup.classList.remove(...stateClasses);
      characterGroup.classList.add(`state-${expressionClass}`);
    }
  }, [state, expressionClass, preset, mouthOpen, svgContent, isBlinking]);

  // Effect for SVG updates
  useEffect(() => {
    updateSvgElements();
  }, [svgContent, updateSvgElements, mouthOpen]);

  return (
    <div
      className={`character-renderer ${characterId} ${expressionClass} ${size}-size ${className}`}
      ref={containerRef}
      onClick={onInteraction}
      onTouchStart={onInteraction}
      data-character-id={characterId}
    >
      <div
        className="character-canvas"
        ref={svgContainerRef}
        dangerouslySetInnerHTML={svgContent ? { __html: svgContent } : undefined}
      />
      {!svgContent && loaded && (
        <div className="character-fallback">
          <div className="character-icon">{characterId.charAt(0).toUpperCase()}</div>
          <div className="character-name">{characterConfig.name}</div>
        </div>
      )}
    </div>
  );
};