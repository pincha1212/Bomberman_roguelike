import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

if (import.meta.env.DEV) {
  void Promise.all([
    import('./engine/sprites2d'),
    import('./engine/spriteManifest'),
    import('./game/pets'),
  ]).then(([sprites2d, spriteManifest, pets]) => {
    (window as unknown as Record<string, unknown>).__spriteAudit = {
      drawPlayer2D: sprites2d.drawPlayer2D,
      drawBomb2D: sprites2d.drawBomb2D,
      getCharacterActionPoseSprite: sprites2d.getCharacterActionPoseSprite,
      createPlayerActionAnim: spriteManifest.createPlayerActionAnim,
      createPetState: pets.createPetState,
    };
  });
}

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(<App />);
}
