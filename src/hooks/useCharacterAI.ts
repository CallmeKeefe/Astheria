import { useState, useEffect, useCallback } from 'react';
import {
  type CharacterId,
  type CharacterAIAssignment,
  type CharacterAIConfig,
  type CharacterTutorPersona,
  loadCharacterAIAssignments,
  saveCharacterAIAssignments,
  getCharacterAIConfig,
  updateCharacterAIConfig,
} from '../types/characterAI';

export const useCharacterAI = () => {
  const [assignments, setAssignments] = useState<CharacterAIAssignment>(() => loadCharacterAIAssignments());

  // Persist on change
  useEffect(() => {
    saveCharacterAIAssignments(assignments);
  }, [assignments]);

  const getCharacterConfig = useCallback((characterId: CharacterId): CharacterAIConfig => {
    return getCharacterAIConfig(assignments, characterId);
  }, [assignments]);

  const updateCharacterConfig = useCallback((characterId: CharacterId, updates: Partial<CharacterAIConfig>) => {
    setAssignments(prev => updateCharacterAIConfig(prev, characterId, updates));
  }, []);

  const setCharacterProvider = useCallback((characterId: CharacterId, provider: CharacterAIConfig['provider']) => {
    updateCharacterConfig(characterId, { provider });
  }, [updateCharacterConfig]);

  const setCharacterModel = useCallback((characterId: CharacterId, model: string) => {
    updateCharacterConfig(characterId, { model });
  }, [updateCharacterConfig]);

  const setCharacterPersona = useCallback((characterId: CharacterId, persona: CharacterTutorPersona) => {
    updateCharacterConfig(characterId, { persona });
  }, [updateCharacterConfig]);

  const resetToDefault = useCallback(() => {
    setAssignments(loadCharacterAIAssignments());
  }, []);

  return {
    assignments,
    getCharacterConfig,
    updateCharacterConfig,
    setCharacterProvider,
    setCharacterModel,
    setCharacterPersona,
    resetToDefault,
  };
};