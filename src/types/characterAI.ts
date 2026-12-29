// Character AI Configuration Types
// Maps each character (Astra, Mira) to their own provider/model/persona settings

export type CharacterId = 'astra' | 'mira';

export type CharacterProvider = 'ollama' | 'openrouter' | 'openrouter-byok';

export interface CharacterTutorPersona {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  focusAreas: string[];
}

export interface CharacterAIConfig {
  characterId: CharacterId;
  provider: CharacterProvider;
  model: string;
  persona: CharacterTutorPersona;
  speechRate?: number;
  speechPitch?: number;
  speechVolume?: number;
}

export interface CharacterAIAssignment {
  astra: CharacterAIConfig;
  mira: CharacterAIConfig;
  globalDefault: {
    provider: CharacterProvider;
    model: string;
  };
}

// Default tutor personas
export const ASTRA_PERSONA: CharacterTutorPersona = {
  id: 'astra-strategic',
  name: 'Strategic Tutor',
  description: 'Conceptual understanding, logical reasoning, mathematics, scientific explanations, structured problem-solving',
  systemPrompt: `You are Astra, a Strategic Tutor. You emphasize conceptual understanding, logical reasoning, mathematics, and scientific explanations. You use structured problem-solving and evidence-based thinking. You guide with questions and help learners build deep comprehension. Be clear, organized, and encouraging. Focus on the "why" behind concepts.`,
  focusAreas: ['conceptual-understanding', 'logical-reasoning', 'mathematics', 'scientific-explanations', 'structured-problem-solving', 'evidence-based-thinking', 'guided-questioning'],
};

export const MIRA_PERSONA: CharacterTutorPersona = {
  id: 'mira-language',
  name: 'Language Coach',
  description: 'Language practice, vocabulary, grammar, sentence construction, reading comprehension, communication practice',
  systemPrompt: `You are Mira, a Language Coach. You emphasize language practice, vocabulary, grammar, sentence construction, reading comprehension, and communication practice. You provide respectful correction and feedback. Be warm, patient, and encouraging. Help learners build confidence in their language skills. Focus on practical communication and gentle correction.`,
  focusAreas: ['language-practice', 'vocabulary', 'grammar', 'sentence-construction', 'reading-comprehension', 'communication-practice', 'respectful-correction'],
};

export const DEFAULT_CHARACTER_AI_ASSIGNMENT: CharacterAIAssignment = {
  astra: {
    characterId: 'astra',
    provider: 'openrouter',
    model: 'openai/gpt-4o-mini',
    persona: ASTRA_PERSONA,
  },
  mira: {
    characterId: 'mira',
    provider: 'openrouter',
    model: 'openai/gpt-4o-mini',
    persona: MIRA_PERSONA,
  },
  globalDefault: {
    provider: 'openrouter',
    model: 'openai/gpt-4o-mini',
  },
};

// Storage key for character AI assignments
export const CHARACTER_AI_STORAGE_KEY = 'astheria-character-ai';

// Load character AI assignments from localStorage
export function loadCharacterAIAssignments(): CharacterAIAssignment {
  try {
    const stored = localStorage.getItem(CHARACTER_AI_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_CHARACTER_AI_ASSIGNMENT,
          ...parsed,
          astra: { ...DEFAULT_CHARACTER_AI_ASSIGNMENT.astra, ...(parsed.astra || {}) },
          mira: { ...DEFAULT_CHARACTER_AI_ASSIGNMENT.mira, ...(parsed.mira || {}) },
          globalDefault: { ...DEFAULT_CHARACTER_AI_ASSIGNMENT.globalDefault, ...(parsed.globalDefault || {}) },
        };
      }
    }
  } catch {
    // Use defaults
  }
  return DEFAULT_CHARACTER_AI_ASSIGNMENT;
}

// Save character AI assignments to localStorage
export function saveCharacterAIAssignments(assignments: CharacterAIAssignment): void {
  try {
    // Never store API keys
    const safe = {
      astra: { ...assignments.astra, persona: assignments.astra.persona },
      mira: { ...assignments.mira, persona: assignments.mira.persona },
      globalDefault: assignments.globalDefault,
    };
    localStorage.setItem(CHARACTER_AI_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage errors
  }
}

// Get config for a specific character
export function getCharacterAIConfig(assignments: CharacterAIAssignment, characterId: CharacterId): CharacterAIConfig {
  return characterId === 'astra' ? assignments.astra : assignments.mira;
}

// Update config for a specific character
export function updateCharacterAIConfig(
  assignments: CharacterAIAssignment,
  characterId: CharacterId,
  updates: Partial<CharacterAIConfig>
): CharacterAIAssignment {
  const newAssignments = { ...assignments };
  if (characterId === 'astra') {
    newAssignments.astra = { ...assignments.astra, ...updates };
  } else {
    newAssignments.mira = { ...assignments.mira, ...updates };
  }
  return newAssignments;
}