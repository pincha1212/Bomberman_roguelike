import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import {
  drawBomb2D,
  drawPlayer2D,
  getCharacterActionPoseSprite,
} from './engine/sprites2d';
import { createPlayerActionAnim } from './engine/spriteManifest';
import { createPetState } from './game/pets';

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__spriteAudit = {
    drawPlayer2D,
    drawBomb2D,
    getCharacterActionPoseSprite,
    createPlayerActionAnim,
    createPetState,
  };
}

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(<App />);
}
