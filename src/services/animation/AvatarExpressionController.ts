/**
 * AvatarExpressionController provides continuous animation management for avatar expressions.
 * Handles idle animations, state transitions, and visual expression updates.
 */

import { AnimationStateName } from './AnimationState';
import { getExpressionPreset, calculateMouthPath, calculatePupilPosition, calculateEyebrowPoints } from '../character/CharacterService';

export interface ExpressionControllerConfig {
  blinkInterval?: number;
  blinkProbability?: number;
  idleMotionIntensity?: number;
}

export interface AnimationFrame {
  time: number;
  deltaTime: number;
  elapsed: number;
}

type AnimationCallback = (frame: AnimationFrame) => void;

export class AvatarExpressionController {
  private currentState: AnimationStateName = AnimationStateName.Idle;
  public __blinkProbability: number = 0.1;
  private callbacks: Set<AnimationCallback> = new Set();
  private isPaused: boolean = false;
  private isVisible: boolean = true;
  private mouthOpen: number = 0;
  private speechAmplitude: number = 0;
  private idleMotionPhase: number = 0;

  constructor(config?: ExpressionControllerConfig) {
    if (config) {
      this.__blinkProbability = config.blinkProbability ?? 0.1;
    }
  }

  public setState(state: AnimationStateName): void {
    this.currentState = state;
    if (state !== AnimationStateName.Speaking && state !== AnimationStateName.Listening) {
      this.mouthOpen = 0;
    }
    this.emitFrame({ time: performance.now(), deltaTime: 0, elapsed: 0 });
  }

  public getState(): AnimationStateName {
    return this.currentState;
  }

  public setMouthOpen(value: number): void {
    this.mouthOpen = Math.max(0, Math.min(1, value));
  }

  public getMouthOpen(): number {
    return this.mouthOpen;
  }

  public updateMouthAmplitude(amplitude: number, smoothing: number = 0.3): void {
    this.speechAmplitude = this.speechAmplitude * (1 - smoothing) + amplitude * smoothing;
    if (this.currentState === AnimationStateName.Speaking || this.speechAmplitude > 0.05) {
      this.mouthOpen = 0.1 + (this.speechAmplitude * 0.9);
    }
  }

  public startSpeaking(): void {
    this.setState(AnimationStateName.Speaking);
  }

  public stopSpeaking(): void {
    if (this.currentState === AnimationStateName.Speaking) {
      this.mouthOpen = 0;
      this.speechAmplitude = 0;
      this.setState(AnimationStateName.Idle);
    }
  }

  public getSpeechAmplitude(): number {
    return this.speechAmplitude;
  }

  public getExpressionPreset() {
    return getExpressionPreset(this.currentState);
  }

  public calculateMouthPath(smile: number = 0, furrow: number = 0): string {
    return calculateMouthPath(this.currentState, this.mouthOpen, smile, furrow);
  }

  public calculatePupilPositions(leftCenterX: number, leftCenterY: number,
                                 rightCenterX: number, rightCenterY: number) {
    const preset = this.getExpressionPreset();
    const leftPos = calculatePupilPosition(leftCenterX, leftCenterY, preset.pupilOffset, 0);
    const rightPos = calculatePupilPosition(rightCenterX, rightCenterY, preset.pupilOffset, 0);
    return { left: leftPos, right: rightPos };
  }

  public calculateEyebrowPaths(leftCenter: number, rightCenter: number) {
    const preset = this.getExpressionPreset();
    return {
      left: calculateEyebrowPoints(leftCenter, preset.browCurve),
      right: calculateEyebrowPoints(rightCenter, preset.browCurve)
    };
  }

  public setBlinkWeight(_weight: number): void {
    // For VRM mode - not used in SVG mode
  }

  public update(deltaTime: number): void {
    if (!this.isPaused && this.isVisible) {
      this.idleMotionPhase += 0.001 * deltaTime;
      if (this.speechAmplitude > 0) {
        this.speechAmplitude *= 0.995;
        if (this.speechAmplitude < 0.01) this.speechAmplitude = 0;
      }
    }
  }

  public updateIdleMotion(intensity: number): void {
    if ([AnimationStateName.Idle, AnimationStateName.Listening].includes(this.currentState as any)) {
      this.idleMotionPhase += 0.001 * intensity;
    }
  }

  public getPupilOffset(): number {
    const preset = this.getExpressionPreset();
    return preset.pupilOffset;
  }

  public dispose(): void {
    this.isPaused = true;
    this.callbacks.clear();
  }

  private emitFrame(frame: AnimationFrame): void {
    this.callbacks.forEach(callback => callback(frame));
  }

  public getIdleMotion(): number {
    return Math.sin(this.idleMotionPhase) * 0.02;
  }
}

export const avatarExpressionController = new AvatarExpressionController();