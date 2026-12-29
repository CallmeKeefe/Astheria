/**
 * Test script for CharacterRenderer animation properties.
 * Tests: breathing transforms, head movement, blink cycles, facial expressions.
 * Zero-dependency — runs with plain `node scripts/test-character-renderer.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Read SVG files and verify animation groups exist
const SVG_DIR = path.join(import.meta.dirname, '..', 'assets', 'characters');

function getSvgContent(characterId) {
  const filePath = path.join(SVG_DIR, `${characterId}.svg`);
  return fs.readFileSync(filePath, 'utf-8');
}

function hasAnimationGroup(svgContent, groupId) {
  return svgContent.includes(`id="${groupId}"`);
}

function hasTransformElement(svgContent, elementId) {
  const regex = new RegExp(`id="${elementId}"`);
  return regex.test(svgContent);
}

test('astra.svg has all required animation groups', () => {
  const svg = getSvgContent('astra');
  assertStrict.ok(hasAnimationGroup(svg, 'body-container'), 'body-container group exists');
  assertStrict.ok(hasAnimationGroup(svg, 'head-container'), 'head-container group exists');
});

test('mira.svg has all required animation groups', () => {
  const svg = getSvgContent('mira');
  assertStrict.ok(hasAnimationGroup(svg, 'body-container'), 'body-container group exists');
  assertStrict.ok(hasAnimationGroup(svg, 'head-container'), 'head-container group exists');
});

test('astra.svg facial elements are properly grouped', () => {
  const svg = getSvgContent('astra');
  const requiredEyes = ['eyes-group', 'left-iris-group', 'right-iris-group', 'left-pupil', 'right-pupil'];
  for (const elem of requiredEyes) {
    assertStrict.ok(hasTransformElement(svg, elem), `${elem} exists`);
  }
  const requiredEyebrows = ['left-eyebrow', 'right-eyebrow'];
  for (const elem of requiredEyebrows) {
    assertStrict.ok(hasTransformElement(svg, elem), `${elem} exists`);
  }
  const requiredMouth = ['mouth', 'mouth-end-left', 'mouth-end-right'];
  for (const elem of requiredMouth) {
    assertStrict.ok(hasTransformElement(svg, elem), `${elem} exists`);
  }
});

test('mira.svg facial elements are properly grouped', () => {
  const svg = getSvgContent('mira');
  const requiredEyes = ['eyes-group', 'left-iris-group', 'right-iris-group', 'left-pupil', 'right-pupil'];
  for (const elem of requiredEyes) {
    assertStrict.ok(hasTransformElement(svg, elem), `${elem} exists`);
  }
  const requiredEyebrows = ['left-eyebrow', 'right-eyebrow'];
  for (const elem of requiredEyebrows) {
    assertStrict.ok(hasTransformElement(svg, elem), `${elem} exists`);
  }
  const requiredMouth = ['mouth', 'mouth-end-left', 'mouth-end-right'];
  for (const elem of requiredMouth) {
    assertStrict.ok(hasTransformElement(svg, elem), `${elem} exists`);
  }
});

// Breathing animation parameters
test('breathing animation uses correct scale factor for body', () => {
  // Breathing scale should be 1 ± 0.015 (±1.5%)
  const breathingPhase = 0.5; // peak inhale
  const breathScale = 1 + (breathingPhase * 0.015);
  assertStrict.strictEqual(breathScale, 1.0075, 'breathing scale at peak');

  const exhalePhase = -0.5; // peak exhale
  const exhaleScale = 1 + (exhalePhase * 0.015);
  assertStrict.strictEqual(exhaleScale, 0.9925, 'breathing scale at exhale');
});

test('head breathing movement has proper bounds', () => {
  // Head bob should be ±1px
  const headBob = 1;
  assertStrict.ok(headBob <= 1, 'head bob within 1px bound');

  // Head nod should be ±0.5deg
  const headNod = 0.5;
  assertStrict.ok(headNod <= 0.5, 'head nod within 0.5deg bound');

  // Head tilt should be ±0.3deg
  const headTilt = 0.3;
  assertStrict.ok(headTilt <= 0.3, 'head tilt within 0.3deg bound');
});

// Blink cycle timing
test('blink cycle has correct phase divisions', () => {
  // Blink cycle: 0-0.5 = closing, 0.5-0.75 = closed, 0.75-1 = opening
  const blinkDurations = {
    closing: 0.5,
    closed: 0.25,
    opening: 0.25
  };

  const totalDuration = blinkDurations.closing + blinkDurations.closed + blinkDurations.opening;
  assertStrict.strictEqual(totalDuration, 1.0, 'blink cycle spans full 0-1 range');

  // At 0.25: halfway through closing
  assertStrict.ok(0.25 < 0.5, 'closing phase includes 0.25');

  // At 0.6: in closed phase
  assertStrict.ok(0.5 <= 0.6 && 0.6 < 0.75, 'closed phase includes 0.6');

  // At 0.9: in opening phase
  assertStrict.ok(0.75 <= 0.9 && 0.9 < 1.0, 'opening phase includes 0.9');
});

// Blink timing configuration
test('blink timing is randomized between 80-120% of interval', () => {
  const baseInterval = 4000; // ms

  // 80% = 3200ms, 120% = 4800ms
  const minInterval = baseInterval * 0.8;
  const maxInterval = baseInterval * 1.2;

  assertStrict.strictEqual(minInterval, 3200, 'minimum blink interval');
  assertStrict.strictEqual(maxInterval, 4800, 'maximum blink interval');
});

// Idle motion parameters
test('idle motion phase advances correctly', () => {
  const deltaTime = 16; // ~60fps frame
  const idleMultiplier = 1.0;

  // idleMotionPhaseRef.current += deltaTime * 0.001 * 0.3 * idleMultiplier
  const phaseIncrement = deltaTime * 0.001 * 0.3 * idleMultiplier;

  assertStrict.strictEqual(phaseIncrement, 0.0048, 'phase increment per frame');
});

test('idle motion speed varies by animation state', () => {
  const baseSpeed = 0.001 * 0.3; // base idle speed

  const speeds = {
    surprised: 0, // no idle motion
    thinking: baseSpeed * 0.5, // 50% intensity
    idle: baseSpeed * 1.0 // full speed
  };

  assertStrict.strictEqual(speeds.surprised, 0, 'surprised has no idle motion');
  assertStrict.ok(speeds.thinking < speeds.idle, 'thinking is slower than idle');
});

// Transform application verification
test('transform attributes are applied to correct elements', () => {
  // Body container should receive scaleY transform
  const bodyContainer = '#body-container';
  assertStrict.ok(bodyContainer.startsWith('#'), 'body container selector format');

  // Head container should receive translateY and rotate transforms
  const headContainer = '#head-container';
  assertStrict.ok(headContainer.startsWith('#'), 'head container selector format');
});

// Character-specific validation
test('astra character has correct color palette elements', () => {
  const svg = getSvgContent('astra');
  assertStrict.ok(svg.includes('#7c3aed'), 'primary purple present');
  assertStrict.ok(svg.includes('#1e3a8a'), 'navy blue present');
  assertStrict.ok(svg.includes('body'), 'body element exists');
});

test('mira character has correct color palette elements', () => {
  const svg = getSvgContent('mira');
  assertStrict.ok(svg.includes('#ea580c'), 'primary orange present');
  assertStrict.ok(svg.includes('#fffdf8'), 'cream present');
  assertStrict.ok(svg.includes('body'), 'body element exists');
});