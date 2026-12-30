import React, { useEffect, useState } from 'react';
import {
  getBombVariantDataUrl,
  getPickupSpriteDataUrl,
  getSpriteSheetsVersion,
  subscribeSpriteSheetsReady,
} from '../engine/sprites2d';
import type { BombVariantId, PowerupId } from '../game/types';
import { BombIcon, POWERUP_SPRITE_PATHS } from './GameIcons';

const publicAsset = (path: string): string => `${import.meta.env.BASE_URL}${path}`;

function useSpriteSheetsVersion(): number {
  const [version, setVersion] = useState<number>(() => getSpriteSheetsVersion());
  useEffect(() => {
    setVersion(getSpriteSheetsVersion());
    return subscribeSpriteSheetsReady(() => setVersion(getSpriteSheetsVersion()));
  }, []);
  return version;
}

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

export const MountIcon: React.FC<{
  className?: string;
  color?: string;
  injured?: boolean;
  powerupId?: PowerupId;
}> = ({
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
