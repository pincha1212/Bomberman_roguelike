import React, { useEffect, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { LeaderboardEntry, fetchTopLeaderboard, subscribeToTopLeaderboard } from '../firebase/leaderboardService';
import { TrophyIcon } from './GameIcons';

interface LeaderboardViewProps {
  currentUser: FirebaseUser | null;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ currentUser }) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchTopLeaderboard(25)
      .then((data) => {
        if (!active) return;
        setEntries(data);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const unsubscribe = subscribeToTopLeaderboard((data) => {
      if (!active) return;
      setEntries(data);
      setLoading(false);
    }, 25);

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="py-10 text-center">
        <p className="font-display text-[11px] text-amber-300 animate-pulse">CARGANDO CLASIFICACIÓN...</p>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="py-8 px-4 text-center rounded-lg bg-slate-900/75 border border-slate-800">
        <TrophyIcon className="w-7 h-7 text-amber-400 mx-auto mb-2" />
        <p className="font-display text-[11px] text-amber-300 mb-1.5">PODIO DISPONIBLE</p>
        <p className="text-xs text-slate-400 leading-relaxed">
          Completá una partida e iniciá sesión con Google para registrar tu mejor marca en la tabla global.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 max-h-[250px] overflow-y-auto pr-1" aria-label="Tabla de clasificación global">
      {entries.map((entry, index) => {
        const isCurrent = Boolean(currentUser && currentUser.uid === entry.userId);
        const rankAccent =
          index === 0
            ? 'text-amber-300 border-amber-400/40 bg-amber-950/25'
            : index === 1
              ? 'text-slate-200 border-slate-400/35 bg-slate-900/80'
              : index === 2
                ? 'text-orange-300 border-orange-500/35 bg-orange-950/20'
                : 'text-slate-400 border-slate-800 bg-slate-900/70';

        return (
          <div
            key={entry.userId || index}
            className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg border ${rankAccent} ${
              isCurrent ? 'ring-1 ring-sky-400' : ''
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-mono-tabular text-xs font-bold w-7 text-center shrink-0">#{index + 1}</span>
              {entry.photoURL ? (
                <img src={entry.photoURL} alt={entry.displayName} className="w-7 h-7 rounded-md object-cover shrink-0" />
              ) : (
                <div className="w-7 h-7 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-300 shrink-0">
                  BM
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {entry.displayName}
                  {isCurrent && <span className="text-sky-300 ml-1.5 text-[10px]">(VOS)</span>}
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-400">
                  NIVEL {entry.depth} · {entry.runTimeFormatted || '00:00'} · {entry.kills} KILLS
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-tabular text-xs font-bold text-amber-300">
                {entry.score.toLocaleString()} PTS
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
