/**
 * Character type definitions for 2D SVG character system
 * Element-level animation support for expressive characters
 */

export interface CharacterPalette {
  primary: string;
  secondary: string;
  accent: string;
  highlight: string;
}

export interface CharacterAnimationConfig {
  blink: boolean;
  blinkInterval?: number;
  idleMotion: boolean;
  expression?: 'smile' | 'furrow' | 'wide';
}

export interface CharacterConfig {
  id: string;
  name: string;
  role: string;
  svgUrl: string | null;
  palette: CharacterPalette;
  animations: Record<string, CharacterAnimationConfig>;
}

export interface ICharacter {
  id: string;
  name: string;
  role: string;
  currentState: string;
  isSpeaking: boolean;
  targetState: string;
}

export interface CharacterState {
  name: string;
  expression: 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'confused' | 'surprised';
  opacity: number;
  scale: number;
}

export interface CharacterElementAnimation {
  // Mouth expressions
  mouthOpen?: number; // 0 to 1
  smile?: number;     // 0 to 1
  furrow?: number;    // 0 to 1

  // Eye expressions
  pupilX?: number;    // -1 to 1, horizontal gaze
  pupilY?: number;    // -1 to 1, vertical gaze
  eyeOpen?: number;   // 0 to 1, for blinking

  // Eyebrow expressions
  browRaise?: number; // 0 to 1

  // Body/head motion
  headTilt?: number;  // -1 to 1
}

export interface CharacterAnimationController {
  setState(state: string): void;
  getState(): string;
  transitionTo(targetState: string, duration?: number): void;
  startSpeaking(visemeData?: VisemeData): void;
  stopSpeaking(): void;
  setElementAnimation(animation: CharacterElementAnimation): void;
  dispose(): void;
}

export interface VisemeData {
  mouthOpen: number;  // 0 to 1
  smile: number;      // 0 to 1
  furrow: number;     // 0 to 1
}