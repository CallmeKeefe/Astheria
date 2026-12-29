import React, { useMemo } from 'react';
import { CharacterRenderer } from './CharacterRenderer';
import { AnimationStateName } from '../services/animation/AnimationState';
import './AvatarCanvas.css';

export interface AvatarCanvasProps {
  modelUrl: string;
}

export const AvatarCanvas: React.FC<AvatarCanvasProps> = ({
  modelUrl,
}) => {
  const characterId = useMemo(() => {
    return modelUrl.includes('astra') ? 'astra' : modelUrl.includes('mira') ? 'mira' : 'astra';
  }, [modelUrl]);

  return (
    <div className="avatar-canvas-container">
      <CharacterRenderer characterId={characterId} state={AnimationStateName.Idle} size="large" />
    </div>
  );
};
