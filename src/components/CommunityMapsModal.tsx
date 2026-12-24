import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  deleteCommunityMap,
  fetchUserLikedMapIds,
  hydrateCommunityMap,
  incrementCommunityMapPlays,
  listCommunityMaps,
  listMyCommunityMaps,
  toggleCommunityMapLike,
  type CommunityMapRecord,
  type CommunityMapSort,
} from '../firebase/communityMapsService';
import { loginWithGoogle } from '../firebase/authService';
import type { CustomMapData } from '../game/mapEditor';
import {
  decodeMapShareCode,
  importMapFromJson,
  type CommunityRecommendedMode,
} from '../game/mapSerializer';
import { GAME_MODE_DEFS, MATCH_RULESET_PRESETS } from '../game/modes';
import type { GameModeId } from '../game/types';
import { MapThumbnailCanvas } from './MapThumbnailCanvas';

interface CommunityMapsModalProps {
  currentUser: FirebaseUser | null;
  onClose: () => void;
  onPlayMap: (map: CustomMapData, recommendedMode?: GameModeId) => void;
  onRemixMap: (map: CustomMapData) => void;
}

const MODE_FILTER_OPTIONS: Array<{ id: CommunityRecommendedMode | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'ffa', label: 'FFA 4P' },
  { id: 'teams2v2', label: '2 vs 2' },
  { id: 'coop', label: 'Co-op' },
  { id: 'roguelike', label: 'Solo' },
  { id: 'survival', label: 'Oleadas' },
];

const SORT_OPTIONS: Array<{ id: CommunityMapSort; label: string }> = [
  { id: 'recent', label: 'Recientes' },
  { id: 'popular', label: 'Más Likes' },
  { id: 'mostPlayed', label: 'Más Jugados' },
];

export const CommunityMapsModal: React.FC<CommunityMapsModalProps> = ({
  currentUser,
  onClose,
  onPlayMap,
  onRemixMap,
}) => {
  const [tab, setTab] = useState<'explore' | 'mine' | 'import'>('explore');
  const [modeFilter, setModeFilter] = useState<CommunityRecommendedMode | 'all'>('all');
  const [sort, setSort] = useState<CommunityMapSort>('recent');
  const [records, setRecords] = useState<CommunityMapRecord[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [shareCodeInput, setShareCodeInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importedPreview, setImportedPreview] = useState<CustomMapData | null>(null);

  const loadMaps = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list =
        tab === 'mine'
          ? await listMyCommunityMaps()
          : await listCommunityMaps({ modeFilter, sort, maxResults: 24 });
      setRecords(list);
      if (currentUser && list.length > 0) {
        const liked = await fetchUserLikedMapIds(list.map((r) => r.id));
        setLikedIds(liked);
      } else {
        setLikedIds(new Set());
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudieron cargar los mapas.';
      setErrorMsg(
        message.includes('permission') || message.includes('Missing or insufficient')
          ? 'Inicia sesión o revisa la conexión con la comunidad para ver los mapas.'
          : message
      );
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [tab, modeFilter, sort, currentUser]);

  useEffect(() => {
    if (tab === 'explore' || tab === 'mine') {
      void loadMaps();
    }
  }, [tab, loadMaps]);

  const hydratedMapById = useMemo(() => {
    const map = new Map<string, CustomMapData>();
    for (const r of records) {
      const decoded = hydrateCommunityMap(r);
      if (decoded) map.set(r.id, decoded);
    }
    return map;
  }, [records]);

  const handleToggleLike = async (rec: CommunityMapRecord) => {
    if (!currentUser) {
      try {
        await loginWithGoogle();
      } catch {
        setErrorMsg('Inicia sesión con Google para dar Me gusta.');
      }
      return;
    }
    const alreadyLiked = likedIds.has(rec.id);
    setBusyId(rec.id);
    try {
      const nowLiked = await toggleCommunityMapLike(rec.id, alreadyLiked);
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (nowLiked) next.add(rec.id);
        else next.delete(rec.id);
        return next;
      });
      setRecords((prev) =>
        prev.map((item) =>
          item.id === rec.id
            ? { ...item, likesCount: Math.max(0, item.likesCount + (nowLiked ? 1 : -1)) }
            : item
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al actualizar Me gusta.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rec: CommunityMapRecord) => {
    setBusyId(rec.id);
    try {
      await deleteCommunityMap(rec.id);
      setRecords((prev) => prev.filter((item) => item.id !== rec.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo eliminar el mapa.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePlay = (rec: CommunityMapRecord) => {
    const decoded = hydratedMapById.get(rec.id);
    if (!decoded) return;
    void incrementCommunityMapPlays(rec.id);
    const targetMode =
      rec.recommendedMode && rec.recommendedMode !== 'any'
        ? (rec.recommendedMode as GameModeId)
        : undefined;
    onPlayMap(decoded, targetMode);
  };

  const handleDecodeShare = () => {
    setImportError(null);
    const trimmed = shareCodeInput.trim();
    if (!trimmed) {
      setImportError('Pega un código BMB1:... o contenido JSON del mapa.');
      setImportedPreview(null);
      return;
    }
    const decoded = trimmed.startsWith('{')
      ? importMapFromJson(trimmed)
      : decodeMapShareCode(trimmed);
    if (!decoded) {
      setImportError('Código o JSON inválido. Verifica que esté completo.');
      setImportedPreview(null);
      return;
    }
    setImportedPreview(decoded);
  };

  const handleJsonFileUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const decoded = importMapFromJson(content);
      if (!decoded) {
        setImportError('El archivo JSON no contiene un mapa válido.');
        setImportedPreview(null);
        return;
      }
      setImportError(null);
      setImportedPreview(decoded);
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060913]/85 p-3 sm:p-6"
      role="dialog"
      aria-label="Mapas de la Comunidad"
    >
      <div className="w-full max-w-[920px] max-h-[90dvh] rounded-2xl bg-[#11172a] border-2 border-amber-400/60 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b101d]">
          <div>
            <h2 className="font-display text-sm text-amber-300 tracking-wide">
              MAPAS DE LA COMUNIDAD
            </h2>
            <p className="text-[11px] text-slate-400">
              Explora arenas creadas por jugadores, juega con sus reglas o edítalas a tu gusto.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            CERRAR
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/80 bg-[#0e1424]">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'explore', label: 'EXPLORAR' },
                { id: 'mine', label: 'MIS MAPAS' },
                { id: 'import', label: 'CÓDIGO / JSON' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black tracking-wide border transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'explore' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as CommunityMapSort)}
                aria-label="Ordenar mapas"
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-200"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void loadMaps()}
                className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                ↻
              </button>
            </div>
          )}
        </div>

        {/* Mode filters */}
        {tab === 'explore' && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-slate-800/60 bg-[#0b101d]/70">
            {MODE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold border transition cursor-pointer ${
                  modeFilter === opt.id
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'import' ? (
            <div className="flex flex-col gap-3 max-w-[620px] mx-auto">
              <div className="rounded-xl border border-slate-700 bg-[#0b101d] p-4 flex flex-col gap-2.5">
                <label className="text-xs font-bold text-amber-300">
                  Importar por código compartido (BMB1:...) o JSON
                </label>
                <textarea
                  rows={4}
                  value={shareCodeInput}
                  onChange={(e) => setShareCodeInput(e.target.value)}
                  placeholder="Pega aquí tu código BMB1:... o el contenido de un archivo .json"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-200 focus:border-amber-400 outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDecodeShare}
                    className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-black tracking-wide hover:bg-amber-300 cursor-pointer"
                  >
                    PREVISUALIZAR MAPA
                  </button>
                  <label className="px-3 py-2 rounded-lg border border-sky-400/50 bg-sky-500/10 text-sky-200 text-xs font-bold cursor-pointer hover:bg-sky-500/20">
                    Subir archivo .JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleJsonFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {importError && <p className="text-xs text-rose-400">{importError}</p>}
              </div>

              {importedPreview && (
                <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/20 p-4 flex flex-col sm:flex-row gap-4 items-center">
                  <MapThumbnailCanvas map={importedPreview} width={220} height={132} />
                  <div className="flex-1 flex flex-col gap-2 min-w-0">
                    <div className="text-sm font-black text-emerald-200 truncate">
                      {importedPreview.name}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {importedPreview.width}×{importedPreview.height} ·{' '}
                      {importedPreview.rails.length} rieles ·{' '}
                      {importedPreview.props?.length ?? 0} decoraciones
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPlayMap(importedPreview)}
                        className="px-4 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-black hover:bg-emerald-300 cursor-pointer"
                      >
                        JUGAR AHORA
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemixMap(importedPreview)}
                        className="px-3 py-1.5 rounded-lg border border-sky-400/60 bg-sky-500/15 text-sky-200 text-xs font-bold hover:bg-sky-500/25 cursor-pointer"
                      >
                        ABRIR EN EDITOR
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : tab === 'mine' && !currentUser ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
              <p className="text-sm text-slate-300">
                Inicia sesión con Google para ver y gestionar tus mapas publicados.
              </p>
              <button
                type="button"
                onClick={() => void loginWithGoogle()}
                className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-black hover:bg-amber-300 cursor-pointer"
              >
                CONECTAR CON GOOGLE
              </button>
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-xs text-slate-400 font-bold tracking-wide">
              Cargando mapas de la comunidad...
            </div>
          ) : errorMsg ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <p className="text-xs text-rose-300">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadMaps()}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Reintentar
              </button>
            </div>
          ) : records.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {tab === 'mine'
                ? 'Todavía no publicaste mapas. Abre el Editor de Mapas y pulsa PUBLICAR.'
                : 'Aún no hay mapas públicos con este filtro. ¡Sé el primero en publicar uno!'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {records.map((rec) => {
                const decoded = hydratedMapById.get(rec.id);
                if (!decoded) return null;
                const liked = likedIds.has(rec.id);
                const modeLabel =
                  rec.recommendedMode !== 'any' && rec.recommendedMode in GAME_MODE_DEFS
                    ? GAME_MODE_DEFS[rec.recommendedMode as GameModeId].shortLabel
                    : 'LIBRE';
                const ruleLabel =
                  decoded.defaultRules &&
                  decoded.defaultRules.presetId !== 'custom' &&
                  decoded.defaultRules.presetId in MATCH_RULESET_PRESETS
                    ? MATCH_RULESET_PRESETS[decoded.defaultRules.presetId].label
                    : decoded.defaultRules
                      ? 'Reglas Custom'
                      : null;

                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-800 bg-[#0b101d] p-2.5 flex flex-col gap-2 hover:border-amber-400/50 transition"
                  >
                    <MapThumbnailCanvas
                      map={decoded}
                      width={260}
                      height={140}
                      className="w-full h-auto"
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-100 truncate">
                          {rec.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          por {rec.authorName} · {decoded.width}×{decoded.height}
                        </div>
                      </div>
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-800 text-[9.5px] font-bold text-amber-300 border border-slate-700">
                        {modeLabel}
                      </span>
                    </div>
                    {rec.description && (
                      <p className="text-[10px] text-slate-400 line-clamp-2 leading-snug">
                        {rec.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/80">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => void handleToggleLike(rec)}
                          className={`font-bold transition cursor-pointer ${
                            liked ? 'text-rose-400' : 'text-slate-400 hover:text-rose-300'
                          }`}
                        >
                          {liked ? '♥' : '♡'} {rec.likesCount}
                        </button>
                        <span>▶ {rec.playsCount}</span>
                      </div>
                      {ruleLabel && (
                        <span className="text-[9.5px] text-sky-300 font-semibold">{ruleLabel}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePlay(rec)}
                        className="flex-1 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black tracking-wide cursor-pointer"
                      >
                        JUGAR
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemixMap(decoded)}
                        className="px-2.5 py-1.5 rounded-lg border border-sky-400/50 bg-sky-500/10 text-sky-200 text-[10.5px] font-bold hover:bg-sky-500/20 cursor-pointer"
                        title="Abrir copia en el editor"
                      >
                        EDITAR
                      </button>
                      {tab === 'mine' && (
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => void handleDelete(rec)}
                          className="px-2 py-1.5 rounded-lg border border-rose-500/50 bg-rose-500/10 text-rose-300 text-[10.5px] font-bold hover:bg-rose-500/20 cursor-pointer"
                          title="Eliminar mapa"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
