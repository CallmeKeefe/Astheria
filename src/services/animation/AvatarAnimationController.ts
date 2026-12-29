/**
 * AvatarAnimationController handles procedural animations for avatar characters.
 * Supports both VRM (Three.js) and SVG-based character rendering.
 *
 * NOTE: This controller is designed for VRM animation. For SVG character rendering,
 * AvatarExpressionController should be used directly via CharacterRenderer.
 */

import { AnimationStateName, ANIMATION_STATES, type AnimationStateConfig } from './AnimationState';
import { AvatarExpressionController } from './AvatarExpressionController';

export class AvatarAnimationController {
  private enabled: boolean = true;

  // State transition support
  private currentStateName: AnimationStateName = AnimationStateName.Idle;
  private targetStateConfig: AnimationStateConfig = ANIMATION_STATES[AnimationStateName.Idle];
  private currentIdleIntensity: number = 0;

  private time: number = 0;
  private lastUpdateTimingMs: number = 0;
  private lastExpressionUpdateTimingMs: number = 0;

  public readonly expressionController: AvatarExpressionController;

  constructor() {
    this.expressionController = new AvatarExpressionController();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getState(): AnimationStateName {
    return this.currentStateName;
  }

  public getLastUpdateTimingMs(): number {
    return this.lastUpdateTimingMs;
  }

  public getLastExpressionUpdateTimingMs(): number {
    return this.lastExpressionUpdateTimingMs;
  }

  public setState(stateName: AnimationStateName): void {
    this.currentStateName = stateName;
    this.targetStateConfig = ANIMATION_STATES[stateName];
    this.expressionController.setState(stateName);
  }

  public update(deltaTime: number): void {
    if (!this.enabled) {
      this.lastUpdateTimingMs = 0;
      this.lastExpressionUpdateTimingMs = 0;
      return;
    }

    const updateStart = performance.now();
    this.time += deltaTime;

    this.updateStateTransitions(deltaTime);

    const expressionStart = performance.now();
    this.expressionController.update(deltaTime);
    this.lastExpressionUpdateTimingMs = performance.now() - expressionStart;
    this.lastUpdateTimingMs = performance.now() - updateStart;
  }

  public dispose(): void {
    this.enabled = false;
    this.expressionController.dispose();
  }

  private updateStateTransitions(deltaTime: number): void {
    const targetIntensity = this.targetStateConfig.enableIdleMotion ? this.targetStateConfig.idleIntensity : 0;
    const lerpSpeed = 3.0 * deltaTime;

    this.currentIdleIntensity += (targetIntensity - this.currentIdleIntensity) * Math.min(1.0, lerpSpeed);
  }
}