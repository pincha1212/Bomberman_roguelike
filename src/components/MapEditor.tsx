import React,{useState} from 'react';
import {createDefaultCustomMap,isCustomMapPlayable,isSpawnSafeTile,loadSavedCustomMap,resizeCustomMap,saveCustomMap,type CustomMapData,type TileRotation} from '../game/mapEditor';
import {TileType,type EditorRailKind} from '../game/types';
interface MapEditorProps{onBack:()=>void;onPlay:(map:CustomMapData)=>void;}
type ToolMode='paint'|'rotate'|'rail'|'eraseRail';
const PALETTE=[{tile:TileType.EMPTY,label:'Suelo'},{tile:TileType.WALL,label:'Muro'},{tile:TileType.BLOCK,label:'Bloque'}];
const RAILS:Array<{kind:EditorRailKind;label:string;description:string}>=[
 {kind:'straight',label:'Recto',description:'Tramo recto'},{kind:'curve',label:'Curva',description:'Giro de 90°'},
 {kind:'fork',label:'Desvío',description:'Bifurcación'},{kind:'boost',label:'Impulsor',description:'Acelera la vagoneta'},
];
const ROTATIONS:Array<{value:TileRotation;label:string;symbol:string}>=[
 {value:0,label:'Norte',symbol:'↑'},{value:1,label:'Este',symbol:'→'},{value:2,label:'Sur',symbol:'↓'},{value:3,label:'Oeste',symbol:'←'},
];
function tileStyle(tile:TileType):React.CSSProperties{
 if(tile===TileType.WALL)return{background:'linear-gradient(145deg,#64748b,#334155 48%,#1e293b)',borderColor:'#94a3b8'};
 if(tile===TileType.BLOCK)return{background:'linear-gradient(145deg,#fbbf24,#b45309 58%,#78350f)',borderColor:'#fcd34d'};
 return{background:'linear-gradient(145deg,#25334a,#111827)',borderColor:'#334155'};
}
function railSymbol(kind:EditorRailKind,rotation:TileRotation):string{
 const symbols:Record<EditorRailKind,string[]>={straight:['┃','━','┃','━'],curve:['└','┌','┐','┘'],fork:['┬','┤','┴','├'],boost:['⇈','⇉','⇊','⇇']};return symbols[kind][rotation];
}
export const MapEditor:React.FC<MapEditorProps>=({onBack,onPlay})=>{
 const [map,setMap]=useState<CustomMapData>(()=>loadSavedCustomMap()??createDefaultCustomMap());
 const [selectedTile,setSelectedTile]=useState<TileType>(TileType.BLOCK),[selectedRail,setSelectedRail]=useState<EditorRailKind>('straight');
 const [rotation,setRotation]=useState<TileRotation>(0),[mode,setMode]=useState<ToolMode>('paint');
 const [sizeDraft,setSizeDraft]=useState({width:map.width,height:map.height}),[status,setStatus]=useState('Los cambios se guardan en este navegador.');
 const persist=(next:CustomMapData)=>{setMap(next);setStatus(saveCustomMap(next)?'Guardado automáticamente.':'No se pudo guardar en el navegador.');};
 const applySize=(w:number,h:number)=>{const next=resizeCustomMap(map,w,h);persist(next);setSizeDraft({width:next.width,height:next.height});};
 const edit=(x:number,y:number)=>{
  const protectedSpawn=isSpawnSafeTile(x,y,map.width,map.height),existing=map.rails.find(r=>r.gx===x&&r.gy===y);
  if(mode==='rail'){
   if(protectedSpawn){setStatus('Las zonas de aparición deben quedar libres.');return;}
   if(map.tiles[y][x]!==TileType.EMPTY){setStatus('Los rieles se colocan sobre suelo libre.');return;}
   persist({...map,rails:[...map.rails.filter(r=>r.gx!==x||r.gy!==y),{gx:x,gy:y,kind:selectedRail,rotation}]});return;
  }
  if(mode==='eraseRail'){if(existing)persist({...map,rails:map.rails.filter(r=>r.gx!==x||r.gy!==y)});return;}
  if(mode==='rotate'&&existing){persist({...map,rails:map.rails.map(r=>r.gx===x&&r.gy===y?{...r,rotation:((r.rotation+1)%4) as TileRotation}:r)});return;}
  const tiles=map.tiles.map(row=>[...row]),rotations=map.rotations.map(row=>[...row]);
  if(mode==='rotate'){if(tiles[y][x]!==TileType.EMPTY)rotations[y][x]=((rotations[y][x]+1)%4) as TileRotation;}
  else{if(protectedSpawn&&selectedTile!==TileType.EMPTY){setStatus('Mantené libres las zonas de aparición y sus pasillos.');return;}tiles[y][x]=selectedTile;rotations[y][x]=selectedTile===TileType.EMPTY?0:rotation;}
  const rails=selectedTile===TileType.EMPTY?map.rails:map.rails.filter(r=>r.gx!==x||r.gy!==y);
  persist({...map,tiles,rotations,rails});
 };
 const play=()=>{if(!isCustomMapPlayable(map)){setStatus('Mantené libres las cuatro zonas de aparición.');return;}if(!saveCustomMap(map)){setStatus('No se pudo guardar el mapa.');return;}onPlay(map);};
 return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#070a14]/95 p-2 sm:p-4 overflow-y-auto">
  <section className="w-full max-w-[1240px] max-h-[96vh] overflow-auto rounded-2xl border border-sky-400/40 bg-[#10182a] p-3 sm:p-5 text-slate-100 shadow-2xl">
   <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-3"><div><p className="text-[10px] uppercase tracking-[0.22em] text-sky-300">Herramienta de creación</p><h1 className="text-lg sm:text-xl font-black tracking-wide">EDITOR DE MAPAS</h1><p className="text-xs text-slate-400">Tablero principal · {map.width} × {map.height} casillas</p></div>
    <button type="button" onClick={onBack} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold">VOLVER</button></header>
   <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[280px_minmax(0,1fr)]"><aside className="flex flex-col gap-3">
    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">Nombre del mapa<input value={map.name} maxLength={32} onChange={e=>persist({...map,name:e.target.value.slice(0,32)})} className="rounded-lg border border-slate-600 bg-[#080f1d] px-3 py-2 text-sm text-white"/></label>
    <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3"><h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">Tamaño y forma</h2>
     <div className="grid grid-cols-2 gap-2"><label className="flex flex-col gap-1 text-[10px] text-slate-400">Ancho<input type="number" min={13} max={50} value={sizeDraft.width} onChange={e=>setSizeDraft(p=>({...p,width:Number(e.target.value)}))} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm text-white"/></label>
      <label className="flex flex-col gap-1 text-[10px] text-slate-400">Alto<input type="number" min={13} max={50} value={sizeDraft.height} onChange={e=>setSizeDraft(p=>({...p,height:Number(e.target.value)}))} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-sm text-white"/></label></div>
     <button type="button" onClick={()=>applySize(sizeDraft.width,sizeDraft.height)} className="mt-2 w-full rounded-lg border border-sky-400/60 bg-sky-500/15 px-2 py-2 text-[11px] font-bold text-sky-100">APLICAR TAMAÑO</button>
     <div className="mt-2 grid grid-cols-3 gap-1"><button type="button" onClick={()=>applySize(20,20)} className="rounded-md border border-slate-700 bg-slate-900 px-1 py-2 text-[9px] font-bold">CUADRADO</button><button type="button" onClick={()=>applySize(34,20)} className="rounded-md border border-slate-700 bg-slate-900 px-1 py-2 text-[9px] font-bold">ANCHO</button><button type="button" onClick={()=>applySize(20,34)} className="rounded-md border border-slate-700 bg-slate-900 px-1 py-2 text-[9px] font-bold">ALTO</button></div>
     <p className="mt-2 text-[9px] leading-relaxed text-slate-500">Dimensiones entre 13 × 13 y 50 × 50. Al cambiar el tamaño se conserva el área común del diseño y se recortan los rieles que queden fuera.</p></div>
    <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3"><h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">Bloques disponibles</h2><div className="grid grid-cols-3 gap-2">
     {PALETTE.map(item=><button key={item.tile} type="button" onClick={()=>{setSelectedTile(item.tile);setMode('paint');}} aria-pressed={selectedTile===item.tile&&mode==='paint'} className={'rounded-lg border p-2 text-center '+(selectedTile===item.tile&&mode==='paint'?'border-sky-300 bg-sky-500/15':'border-slate-700 bg-slate-900')}><span className="mx-auto mb-1 block h-7 w-7 rounded-md border" style={tileStyle(item.tile)}/><span className="text-[10px] font-bold">{item.label}</span></button>)}</div></div>
    <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3"><h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">Rieles</h2><div className="grid grid-cols-2 gap-2">
     {RAILS.map(item=><button key={item.kind} type="button" onClick={()=>{setSelectedRail(item.kind);setMode('rail');}} aria-pressed={selectedRail===item.kind&&mode==='rail'} title={item.description} className={'rounded-lg border px-2 py-2 text-left '+(selectedRail===item.kind&&mode==='rail'?'border-amber-300 bg-amber-500/15':'border-slate-700 bg-slate-900')}><span className="block text-lg leading-none text-amber-200">{railSymbol(item.kind,rotation)}</span><span className="mt-1 block text-[10px] font-bold">{item.label}</span></button>)}</div>
     <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setMode('eraseRail')} aria-pressed={mode==='eraseRail'} className={'rounded-lg border px-2 py-2 text-[10px] font-bold '+(mode==='eraseRail'?'border-rose-300 bg-rose-500/15':'border-slate-700 bg-slate-900')}>BORRAR RIEL</button><button type="button" onClick={()=>setMode('rotate')} aria-pressed={mode==='rotate'} className={'rounded-lg border px-2 py-2 text-[10px] font-bold '+(mode==='rotate'?'border-sky-300 bg-sky-500/15':'border-slate-700 bg-slate-900')}>GIRAR PIEZA</button></div>
     <p className="mt-2 text-[9px] leading-relaxed text-slate-500">Recto, curva, desvío e impulsor. Sin rampas ni plataformas elevadas. La vagoneta conserva el salto al cruzar un hueco de una casilla conectado a otro riel.</p></div>
    <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3"><h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">Orientación</h2><div className="grid grid-cols-4 gap-1.5">
     {ROTATIONS.map(item=><button key={item.value} type="button" onClick={()=>setRotation(item.value)} aria-label={item.label} aria-pressed={rotation===item.value} className={'rounded-lg border py-2 text-lg font-bold '+(rotation===item.value?'border-sky-300 bg-sky-500/20':'border-slate-700 bg-slate-900')}>{item.symbol}</button>)}</div><p className="mt-2 text-[9px] text-slate-500">Cada giro equivale a 90°.</p></div>
    <div className="flex flex-col gap-2 border-t border-slate-700 pt-3"><button type="button" onClick={()=>setStatus(saveCustomMap(map)?'Mapa guardado.':'No se pudo guardar.')} className="rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-3 py-2.5 text-xs font-black text-emerald-200">GUARDAR MAPA</button><button type="button" onClick={play} disabled={!isCustomMapPlayable(map)} className="rounded-lg bg-sky-400 px-3 py-3 text-xs font-black text-slate-950 disabled:opacity-40">PROBAR MAPA</button><button type="button" onClick={()=>{const fresh=createDefaultCustomMap();persist(fresh);setSizeDraft({width:fresh.width,height:fresh.height});}} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[10px] font-bold text-slate-400">RESTABLECER PLANTILLA</button></div>
    <p className="text-[10px] leading-relaxed text-slate-400" aria-live="polite">{status}</p><p className="text-[10px] leading-relaxed text-slate-500">Las cuatro zonas de aparición quedan protegidas. Los rieles se guardan junto con el mapa.</p>
   </aside>
   <div className="min-w-0"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Vista del tablero</h2><span className="text-[10px] text-slate-500">Clic para colocar · Girar pieza · Borrar riel</span></div>
    <div className="overflow-auto rounded-xl border border-slate-700 bg-[#070d18] p-2"><div role="grid" aria-label={'Tablero editable de '+map.width+' columnas por '+map.height+' filas'} className="grid gap-[2px] touch-pan-x touch-pan-y" style={{gridTemplateColumns:'repeat('+map.width+',minmax(0,1fr))',minWidth:Math.max(600,map.width*20)}}>
     {map.tiles.map((row,y)=>row.map((tile,x)=>{const rot=map.rotations[y][x],rail=map.rails.find(r=>r.gx===x&&r.gy===y);const spawn=['a','b','c','d'].findIndex((_,i)=>i===0?x===1&&y===1:i===1?x===map.width-2&&y===1:i===2?x===1&&y===map.height-2:x===map.width-2&&y===map.height-2);const label=tile===TileType.WALL?'Muro':tile===TileType.BLOCK?'Bloque rompible':'Suelo';
      return <button key={x+'-'+y} type="button" role="gridcell" onClick={()=>edit(x,y)} aria-label={'Fila '+(y+1)+', columna '+(x+1)+': '+label+(rail?', riel '+rail.kind:'')} title={label+(rail?' · Riel '+rail.kind:'')} className="relative aspect-square min-w-0 overflow-hidden rounded-[2px] border p-0" style={tileStyle(tile)}>
       {tile!==TileType.EMPTY&&<span className="absolute inset-0 flex items-center justify-center text-[8px] font-black text-white/90" aria-hidden="true">{ROTATIONS[rot].symbol}</span>}
       {rail&&<span className="absolute inset-0 flex items-center justify-center text-[18px] leading-none font-black text-amber-100 drop-shadow-[0_1px_2px_rgba(0,0,0,1)]" aria-hidden="true">{railSymbol(rail.kind,rail.rotation)}</span>}
       {spawn>=0&&<span className="absolute bottom-0 right-0 rounded-tl bg-sky-400/70 px-[2px] text-[6px] font-black text-white" aria-hidden="true">{'J'+(spawn+1)}</span>}
      </button>;
     }))}
    </div></div>
   </div></div>
  </section>
 </div>;
};
