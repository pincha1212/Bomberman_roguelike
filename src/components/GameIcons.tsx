import React, { useEffect, useState } from 'react';
import {
  getBombVariantDataUrl,
  getPickupSpriteDataUrl,
  getSpriteSheetsVersion,
  subscribeSpriteSheetsReady,
} from '../engine/sprites2d';
import { getCharacterDef } from '../game/characters';
import { BombVariantId, CharacterId, PowerupId } from '../game/types';

function useSpriteSheetsVersion(): number {
  const [version, setVersion] = useState<number>(() => getSpriteSheetsVersion());
  useEffect(() => {
    setVersion(getSpriteSheetsVersion());
    return subscribeSpriteSheetsReady(() => setVersion(getSpriteSheetsVersion()));
  }, []);
  return version;
}

const publicAsset = (path: string): string => `${import.meta.env.BASE_URL}${path}`;

interface IconProps {
  className?: string;
}

export const BomberFaceIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <img
    src={publicAsset('assets/sprites/bomberman-avatar.png')}
    alt="Bomberman"
    className={`${className} object-contain`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const HeartIcon: React.FC<IconProps & { filled?: boolean }> = ({ className = 'w-4 h-4', filled = true }) => (
  <img
    src={publicAsset('assets/sprites/powerup-health-up-96.png')}
    alt={filled ? 'Vida' : 'Vida vacía'}
    className={`${className} object-contain inline-block ${filled ? '' : 'opacity-25 grayscale brightness-75'}`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const ShieldIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-shield-up-96.png')}
    alt="Escudo"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const BombIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-bomb-up-96.png')}
    alt="Bomba"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const FlameIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-fire-up-96.png')}
    alt="Alcance"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const BoltIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-bolt-96.png')}
    alt="Energía"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const SpeedIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-speed-up-96.png')}
    alt="Velocidad"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const BootIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-kick-96.png')}
    alt="Patada"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const GrabIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-grab-96.png')}
    alt="Agarre"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const ThrowIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-throw-96.png')}
    alt="Lanzamiento"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const VisionIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <img
    src={publicAsset('assets/sprites/powerup-vision-up-96.png')}
    alt="Visor Táctico"
    className={`${className} object-contain inline-block`}
    style={{ imageRendering: 'pixelated' }}
  />
);

export const POWERUP_SPRITE_PATHS: Record<string, string> = {
  BOMB_UP: 'assets/sprites/powerup-bomb-up-96.png',
  FIRE_UP: 'assets/sprites/powerup-fire-up-96.png',
  SPEED_UP: 'assets/sprites/powerup-speed-up-96.png',
  HEALTH_UP: 'assets/sprites/powerup-health-up-96.png',
  SHIELD_UP: 'assets/sprites/powerup-shield-up-96.png',
  GRAB: 'assets/sprites/powerup-grab-96.png',
  THROW: 'assets/sprites/powerup-throw-96.png',
  KICK: 'assets/sprites/powerup-kick-96.png',
  VISION_UP: 'assets/sprites/powerup-vision-up-96.png',
};

const PET_EGG_COLORS: Record<string, string> = {
  MOUNT_BEAST: '#f59e0b',
  PET_EGG_AMBER: '#f59e0b',
  PET_EGG_CRIMSON: '#ef4444',
  PET_EGG_CYAN: '#22d3ee',
  PET_EGG_EMERALD: '#34d399',
};

export const BombVariantSpriteIcon: React.FC<{
  variant: BombVariantId;
  className?: string;
  alt?: string;
}> = ({ variant, className = 'w-5 h-5', alt }) => {
  useSpriteSheetsVersion();
  const dataUrl = getBombVariantDataUrl(variant);
  if (!dataUrl) {
    return <BombIcon className={className} />;
  }
  return (
    <img
      src={dataUrl}
      alt={alt ?? `Bomba ${variant}`}
      className={`${className} object-contain inline-block shrink-0`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export const MountIcon: React.FC<IconProps & { color?: string; injured?: boolean; powerupId?: PowerupId }> = ({
  className = 'w-4 h-4',
  color = '#f59e0b',
  injured = false,
  powerupId,
}) => {
  useSpriteSheetsVersion();
  const eggId: PowerupId =
    powerupId ??
    (color === '#ef4444'
      ? 'PET_EGG_CRIMSON'
      : color === '#22d3ee'
        ? 'PET_EGG_CYAN'
        : color === '#34d399'
          ? 'PET_EGG_EMERALD'
          : 'PET_EGG_AMBER');
  const spriteUrl = getPickupSpriteDataUrl(eggId);
  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt="Huevo de mascota"
        className={`${className} object-contain inline-block shrink-0 ${injured ? 'opacity-70 grayscale-[35%]' : ''}`}
        style={{ imageRendering: 'pixelated' }}
      />
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${className} ${injured ? 'opacity-70' : ''}`} aria-hidden="true">
      <ellipse cx="12" cy="13" rx="7.5" ry="6.5" fill="#f8fafc" stroke={injured ? '#fb7185' : '#15192b'} strokeWidth={1.8} />
      <circle cx="9.5" cy="11.5" r="2.1" fill={color} />
      <circle cx="14.5" cy="14.5" r="2.2" fill={color} />
      <circle cx="14" cy="9.5" r="1.4" fill={color} />
    </svg>
  );
};

export const PowerupSpriteIcon: React.FC<{
  powerupId?: string;
  className?: string;
  fallback?: React.ReactNode;
}> = ({ powerupId, className = 'w-5 h-5', fallback }) => {
  useSpriteSheetsVersion();
  const bakedUrl = powerupId ? getPickupSpriteDataUrl(powerupId as PowerupId) : null;
  if (bakedUrl) {
    return (
      <img
        src={bakedUrl}
        alt={powerupId}
        className={`${className} object-contain inline-block shrink-0`}
        style={{ imageRendering: 'pixelated' }}
      />
    );
  }
  const eggColor = powerupId ? PET_EGG_COLORS[powerupId] : undefined;
  if (eggColor) {
    return <MountIcon className={`${className} shrink-0`} color={eggColor} powerupId={powerupId as PowerupId} />;
  }
  const rel = powerupId ? POWERUP_SPRITE_PATHS[powerupId] : undefined;
  if (!rel) return <>{fallback ?? null}</>;
  return (
    <img
      src={publicAsset(rel)}
      alt={powerupId}
      className={`${className} object-contain inline-block shrink-0`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export const TrophyIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 4h10v5a5 5 0 01-10 0V4zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v5M8 20h8"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SoundIcon: React.FC<IconProps & { muted?: boolean }> = ({ className = 'w-4 h-4', muted = false }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 9h4l5-4v14l-5-4H4V9z" fill="currentColor" opacity={0.2} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
    {muted ? (
      <path d="M16 9l5 6M21 9l-5 6" stroke="#fb7185" strokeWidth={2} strokeLinecap="round" />
    ) : (
      <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    )}
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
    <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
  </svg>
);

export const InfoIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth={2} />
    <path d="M12 11v6M12 7.5h.01" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
  </svg>
);

export const FullscreenIcon: React.FC<IconProps & { active?: boolean }> = ({ className = 'w-4 h-4', active = false }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    {active ? (
      <path
        d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ) : (
      <path
        d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </svg>
);

export const TitleEmblem: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 72 72" fill="none" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="classicEmblemGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="36" cy="36" r="34" fill="url(#classicEmblemGlow)" />
    {/* Cross flame burst behind crest */}
    <path
      d="M36 6l5 17 17-5-10 15 16 7-17 5 6 17-17-10-11 14 2-18-17-4 15-9-11-15 17 4L36 6z"
      fill="#f97316"
      stroke="#15192b"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Authentic user Bomberman pixel art avatar centered in crest */}
    <image
      href={publicAsset('assets/sprites/bomberman-avatar.png')}
      x="17"
      y="12"
      width="38"
      height="45"
      style={{ imageRendering: 'pixelated' }}
    />
    {/* Glossy lit bomb tucked at bottom-right */}
    <circle cx="52" cy="50" r="12" fill="#1e293b" stroke="#15192b" strokeWidth="2.4" />
    <ellipse cx="48" cy="46" rx="3.4" ry="1.9" transform="rotate(-30 48 46)" fill="#ffffff" fillOpacity="0.6" />
    <path d="M55 38.5c3-4 7-4 10-2" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="66" cy="37" r="3.8" fill="#facc15" />
    <circle cx="66" cy="37" r="1.7" fill="#ffffff" />
  </svg>
);

const CHARACTER_AVATAR_PATHS: Record<CharacterId, string> = {
  classic: 'assets/sprites/bomberman-avatar.png',
  ignis: 'assets/sprites/avatar-ignis.png',
  volt: 'assets/sprites/avatar-volt.png',
  titan: 'assets/sprites/avatar-titan.png',
};

export const CharacterAvatar: React.FC<{
  characterId: CharacterId;
  className?: string;
}> = ({ characterId, className = 'w-10 h-10' }) => {
  const def = getCharacterDef(characterId);
  const avatarPath = CHARACTER_AVATAR_PATHS[characterId] ?? CHARACTER_AVATAR_PATHS.classic;
  return (
    <img
      src={publicAsset(avatarPath)}
      alt={def.name}
      className={`${className} object-contain shrink-0`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

