/**
 * Character Service - 2D SVG character rendering with element-level animation
 * Provides expressive character animation through direct SVG element manipulation
 */

import type { CharacterElementAnimation, VisemeData } from '../../types/character';
import { AnimationStateName } from '../animation/AnimationState';

export interface ExpressionDefinition {
  pupilOffset: number;
  mouthWidth: number;
  mouthHeight: number;
  browCurve: number;
  blinkProbability: number;
}

// Animation presets for each state - element-specific transformations
export const EXPRESSION_PRESETS: Record<string, ExpressionDefinition> = {
  idle: {
    pupilOffset: 0,
    mouthWidth: 1.0,
    mouthHeight: 0.3,
    browCurve: 0,
    blinkProbability: 0.1,
  },
  listening: {
    pupilOffset: 0.2,
    mouthWidth: 0.9,
    mouthHeight: 0.2,
    browCurve: 0.1,
    blinkProbability: 0.2,
  },
  thinking: {
    pupilOffset: -0.3,
    mouthWidth: 0.6,
    mouthHeight: 0.1,
    browCurve: -0.5,
    blinkProbability: 0.15,
  },
  speaking: {
    pupilOffset: 0,
    mouthWidth: 0.8,
    mouthHeight: 0.8,
    browCurve: 0,
    blinkProbability: 0.05,
  },
  happy: {
    pupilOffset: 0,
    mouthWidth: 1.2,
    mouthHeight: 0.4,
    browCurve: 0.2,
    blinkProbability: 0.25,
  },
  confused: {
    pupilOffset: 0.1,
    mouthWidth: 0.7,
    mouthHeight: 0.6,
    browCurve: -0.3,
    blinkProbability: 0.3,
  },
  surprised: {
    pupilOffset: 0,
    mouthWidth: 1.0,
    mouthHeight: 1.2,
    browCurve: 0.5,
    blinkProbability: 0.4,
  },
};

// Mouth path calculations based on expression
export function calculateMouthPath(
  state: AnimationStateName | string,
  mouthOpen: number = 0,
  smile: number = 0,
  furrow: number = 0
): string {
  const baseX1 = 90;
  const baseX2 = 166;
  const baseY = 105;

  // Calculate mouth curve based on state and parameters
  let controlY = baseY;

  if (state === 'speaking' || mouthOpen > 0) {
    controlY = baseY - (mouthOpen * 25);
  } else if (state === 'happy' || smile > 0.5) {
    controlY = baseY - 8 - (smile * 6);
  }

  // Adjust for furrow (confused/critical state)
  if (furrow > 0) {
    controlY = baseY + (furrow * 10);
  }

  const mouthWidth = 1 + (smile * 0.2) - (furrow * 0.1);

  const x1 = baseX1 - (30 * mouthWidth);
  const x2 = baseX2 + (30 * mouthWidth);
  const curveHeight = Math.abs(controlY - baseY);

  // Create the mouth path
  if (curveHeight > 0) {
    return `M${x1} ${baseY} Q${(x1 + x2) / 2} ${controlY} ${x2} ${baseY}`;
  } else {
    return `M${x1} ${baseY} Q${(x1 + x2) / 2} ${baseY - 2} ${x2} ${baseY}`;
  }
}

// Calculate pupil position based on gaze
export function calculatePupilPosition(
  centerX: number,
  centerY: number,
  pupilOffsetX: number,  // -1 to 1
  pupilOffsetY: number   // -1 to 1
): { cx: number; cy: number } {
  // Pupils can move up to 5 pixels from center
  const maxOffset = 5;
  const cx = centerX + (pupilOffsetX * maxOffset);
  const cy = centerY + (pupilOffsetY * maxOffset);
  return { cx, cy };
}

// Calculate eyebrow position based on emotional state
export function calculateEyebrowPoints(
  center: number,
  browCurve: number  // -1 (furrowed) to 1 (raised)
): string {
  const baseY = 62;
  const controlOffset = -8 + (browCurve * 8);
  return `M${center - 30} ${baseY} Q${center} ${baseY + controlOffset} ${center + 30} ${baseY}`;
}

// Convert viseme data to mouth animation parameters
export function visemeToMouth(mouthOpen: number, smile: number, furrow: number): { open: number; curve: number } {
  return {
    open: mouthOpen,
    curve: smile * 0.3 - furrow * 0.3,
  };
}

// Get expression preset for a given state
export function getExpressionPreset(state: AnimationStateName | string): ExpressionDefinition {
  return EXPRESSION_PRESETS[state.toString()] ?? EXPRESSION_PRESETS.idle;
}

// Convert viseme data to element animation
export function visemeToAnimation(visemeData: VisemeData | undefined): CharacterElementAnimation {
  if (!visemeData) {
    return {};
  }
  return {
    mouthOpen: visemeData.mouthOpen,
    smile: visemeData.smile,
    furrow: visemeData.furrow,
  };
}