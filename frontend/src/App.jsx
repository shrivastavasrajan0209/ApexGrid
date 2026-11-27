import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import {
  Trophy,
  Flag,
  Calendar,
  Gauge,
  MapPin,
  Newspaper,
  RefreshCw,
  Search,
  ArrowUp,
  ArrowDown,
  Minus,
  Award,
  Activity,
  Clock,
  X,
  ExternalLink,
  Radio,
  Zap,
  ChevronRight,
  Swords,
  Layers,
  Server,
} from 'lucide-react';

// ============================================================================
// FULL-STACK API CONFIG (FastAPI Backend + Automatic Direct Fallback)
// ============================================================================
const API_BASE = (import.meta.env?.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const JOLPICA_BASE = 'https://api.jolpi.ca/ergast/f1';

const TEAM_COLORS = {
  red_bull: '#3671C6',
  mercedes: '#27F4D2',
  ferrari: '#E8002D',
  mclaren: '#FF8000',
  aston_martin: '#229971',
  alpine: '#FF87BC',
  williams: '#64C4FF',
  rb: '#6692FF',
  alphatauri: '#5E8FAA',
  sauber: '#52E252',
  alfa: '#C92D4B',
  audi: '#F50537',
  haas: '#B6BABD',
  cadillac: '#D4AF37',
};

const TIRE_COLORS = {
  SOFT: '#E10600',
  MEDIUM: '#FFD100',
  HARD: '#F1F5F9',
  INTERMEDIATE: '#22C55E',
  WET: '#3B82F6',
  UNKNOWN: '#64748B',
};

const DRIVER_PHOTO_URLS = {
  VER: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/M/MAXVER01_Max_Verstappen/maxver01.png.transform/2col/image.png',
  HAM: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/L/LEWHAM01_Lewis_Hamilton/lewham01.png.transform/2col/image.png',
  LEC: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/C/CHALEC01_Charles_Leclerc/chalec01.png.transform/2col/image.png',
  NOR: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/L/LANNOR01_Lando_Norris/lannor01.png.transform/2col/image.png',
  PIA: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/O/OSCPIA01_Oscar_Piastri/oscpia01.png.transform/2col/image.png',
  RUS: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/G/GEORUS01_George_Russell/georus01.png.transform/2col/image.png',
  SAI: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/C/CARSAI01_Carlos_Sainz/carsai01.png.transform/2col/image.png',
  ALO: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/F/FERALO01_Fernando_Alonso/feralo01.png.transform/2col/image.png',
  PER: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/S/SERPER01_Sergio_Perez/serper01.png.transform/2col/image.png',
  ANT: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/K/KIMANT01_Kimi_Antonelli/kimant01.png.transform/2col/image.png',
  BEA: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/O/OLIBEA01_Oliver_Bearman/olibea01.png.transform/2col/image.png',
  ALB: 'https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/A/ALEALB01_Alexander_Albon/alealb01.png.transform/2col/image.png',
};

function getTeamColor(id = '', name = '') {
  const k = (id || '').toLowerCase();
  const n = (name || '').toLowerCase();
  if (TEAM_COLORS[k]) return TEAM_COLORS[k];
  if (n.includes('red bull')) return TEAM_COLORS.red_bull;
  if (n.includes('mercedes')) return TEAM_COLORS.mercedes;
  if (n.includes('ferrari')) return TEAM_COLORS.ferrari;
  if (n.includes('mclaren')) return TEAM_COLORS.mclaren;
  if (n.includes('aston')) return TEAM_COLORS.aston_martin;
  if (n.includes('alpine')) return TEAM_COLORS.alpine;
  if (n.includes('williams')) return TEAM_COLORS.williams;
  if (n.includes('haas')) return TEAM_COLORS.haas;
  return '#E10600';
}

function formatDate(str) {
  if (!str) return 'TBD';
  try {
    return new Date(str).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return str;
  }
}

async function fetchJson(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(id);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

// ============================================================================
// BUILT-IN FALLBACK DATA & CIRCUITS / NEWS DATABASES
// ============================================================================
function mkDriver(pos, id, code, num, given, family, nat, teamId, teamName, pts, wins) {
  return {
    position: String(pos),
    points: String(pts),
    wins: String(wins),
    Driver: { driverId: id, code, permanentNumber: String(num), givenName: given, familyName: family, nationality: nat },
    Constructors: [{ constructorId: teamId, name: teamName }],
  };
}

function mkConstructor(pos, id, name, nat, pts, wins) {
  return { position: String(pos), points: String(pts), wins: String(wins), Constructor: { constructorId: id, name, nationality: nat } };
}

function mkRace(round, name, circuitId, circuitName, locality, country, date) {
  return { round: String(round), raceName: name, date, Circuit: { circuitId, circuitName, Location: { locality, country } } };
}

const FALLBACK_2026 = {
  drivers: [
    mkDriver(1, 'russell', 'RUS', 63, 'George', 'Russell', 'British', 'mercedes', 'Mercedes', 392, 6),
    mkDriver(2, 'norris', 'NOR', 1, 'Lando', 'Norris', 'British', 'mclaren', 'McLaren', 378, 5),
    mkDriver(3, 'leclerc', 'LEC', 16, 'Charles', 'Leclerc', 'Monegasque', 'ferrari', 'Ferrari', 351, 4),
    mkDriver(4, 'max_verstappen', 'VER', 3, 'Max', 'Verstappen', 'Dutch', 'red_bull', 'Red Bull', 338, 4),
    mkDriver(5, 'piastri', 'PIA', 81, 'Oscar', 'Piastri', 'Australian', 'mclaren', 'McLaren', 302, 2),
    mkDriver(6, 'hamilton', 'HAM', 44, 'Lewis', 'Hamilton', 'British', 'ferrari', 'Ferrari', 274, 1),
    mkDriver(7, 'antonelli', 'ANT', 12, 'Kimi', 'Antonelli', 'Italian', 'mercedes', 'Mercedes', 236, 1),
    mkDriver(8, 'alonso', 'ALO', 14, 'Fernando', 'Alonso', 'Spanish', 'aston_martin', 'Aston Martin', 148, 0),
    mkDriver(9, 'sainz', 'SAI', 55, 'Carlos', 'Sainz', 'Spanish', 'williams', 'Williams', 118, 0),
    mkDriver(10, 'bearman', 'BEA', 87, 'Oliver', 'Bearman', 'British', 'haas', 'Haas F1 Team', 84, 0),
  ],
  constructors: [
    mkConstructor(1, 'mclaren', 'McLaren', 'British', 680, 7),
    mkConstructor(2, 'mercedes', 'Mercedes', 'German', 628, 7),
    mkConstructor(3, 'ferrari', 'Ferrari', 'Italian', 625, 5),
    mkConstructor(4, 'red_bull', 'Red Bull', 'Austrian', 412, 4),
    mkConstructor(5, 'aston_martin', 'Aston Martin', 'British', 214, 0),
    mkConstructor(6, 'williams', 'Williams', 'British', 194, 0),
  ],
  races: [
    mkRace(1, 'Australian Grand Prix', 'albert_park', 'Albert Park Circuit', 'Melbourne', 'Australia', '2026-03-08'),
    mkRace(12, 'British Grand Prix', 'silverstone', 'Silverstone Circuit', 'Silverstone', 'UK', '2026-07-05'),
    mkRace(16, 'Spanish Grand Prix (Madrid)', 'madring', 'MADRING Circuit', 'Madrid', 'Spain', '2026-09-13'),
    mkRace(23, 'Qatar Grand Prix', 'losail', 'Lusail International Circuit', 'Lusail', 'Qatar', '2026-11-29'),
    mkRace(24, 'Abu Dhabi Grand Prix', 'yas_marina', 'Yas Marina Circuit', 'Abu Dhabi', 'UAE', '2026-12-06'),
  ],
};

const CIRCUITS_DB = [
  {
    id: 'albert_park',
    name: 'Albert Park Circuit',
    gp: 'Australian Grand Prix',
    country: 'Australia',
    city: 'Melbourne',
    lengthKm: 5.278,
    turns: 14,
    drsCount: 4,
    type: 'Street',
    lapRecord: '1:19.813 (C. Leclerc, 2024)',
    svgPath: 'M 70 190 L 210 190 Q 250 190 265 160 L 295 110 Q 320 75 360 85 L 430 110 Q 455 125 435 155 L 365 195 Q 325 220 280 215 L 150 235 Q 80 245 55 215 Z',
    drsZones: [
      { id: 1, name: 'Main Pit Straight (T14 → T1)', detection: 'Before T13', length: '680m', path: 'M 80 190 L 195 190', detPt: [65, 208] },
      { id: 2, name: 'Lakeside Run (T2 → T3)', detection: 'Before T13', length: '620m', path: 'M 255 170 L 292 114', detPt: [240, 185] },
      { id: 3, name: 'Back Straight (T8 → T9)', detection: 'After T6', length: '890m', path: 'M 345 84 L 424 108', detPt: [322, 84] },
      { id: 4, name: 'South Lake Straight (T10 → T11)', detection: 'After T6', length: '640m', path: 'M 426 160 L 368 193', detPt: [442, 138] },
    ],
    keyTurns: [
      { num: 1, name: 'Jones Chicane', speed: '135 km/h', gear: '3rd', x: 222, y: 188, note: 'Heavy braking zone and prime Lap 1 passing spot.' },
      { num: 9, name: 'Lakeside Chicane', speed: '245 km/h', gear: '6th', x: 438, y: 122, note: 'Ultra-fast left-right flick at 4.5G lateral load.' },
      { num: 14, name: 'Final Corner', speed: '125 km/h', gear: '3rd', x: 74, y: 224, note: 'Crucial exit traction onto the main straight.' },
    ],
  },
  {
    id: 'silverstone',
    name: 'Silverstone Circuit',
    gp: 'British Grand Prix',
    country: 'UK',
    city: 'Silverstone',
    lengthKm: 5.891,
    turns: 18,
    drsCount: 2,
    type: 'High-Speed',
    lapRecord: '1:27.097 (M. Verstappen, 2020)',
    svgPath: 'M 75 190 L 190 170 L 235 110 L 330 95 L 430 135 L 415 195 L 310 185 L 250 230 L 120 230 Z',
    drsZones: [
      { id: 1, name: 'Wellington Straight (T5 → T6)', detection: 'Before T3', length: '770m', path: 'M 244 108 L 320 96', detPt: [210, 145] },
      { id: 2, name: 'Hangar Straight (T14 → T15)', detection: 'Before Maggotts', length: '870m', path: 'M 406 194 L 320 186', detPt: [425, 148] },
    ],
    keyTurns: [
      { num: 9, name: 'Copse Corner', speed: '295 km/h', gear: '7th', x: 342, y: 98, note: 'High-speed right-hander taken near flat-out.' },
      { num: 10, name: 'Maggotts–Becketts', speed: '255 km/h', gear: '6th', x: 426, y: 145, note: 'Iconic high-speed aero direction-change sequence.' },
      { num: 15, name: 'Stowe', speed: '185 km/h', gear: '4th', x: 306, y: 192, note: 'Key overtaking zone after Hangar Straight.' },
    ],
  },
  {
    id: 'monza',
    name: 'Autodromo Nazionale Monza',
    gp: 'Italian Grand Prix',
    country: 'Italy',
    city: 'Monza',
    lengthKm: 5.793,
    turns: 11,
    drsCount: 2,
    type: 'High-Speed',
    lapRecord: '1:21.046 (R. Barrichello, 2004)',
    svgPath: 'M 60 215 L 270 215 L 295 190 L 340 120 L 425 100 Q 445 125 420 155 L 330 225 Q 250 245 120 245 Q 55 245 60 215 Z',
    drsZones: [
      { id: 1, name: 'Main Pit Straight (T11 → T1)', detection: 'Before Parabolica', length: '1,120m', path: 'M 75 215 L 260 215', detPt: [92, 240] },
      { id: 2, name: 'Serraglio Straight (T7 → T8)', detection: 'Between Lesmos', length: '950m', path: 'M 412 162 L 338 220', detPt: [425, 118] },
    ],
    keyTurns: [
      { num: 1, name: 'Variante del Rettifilo', speed: '68 km/h', gear: '1st', x: 278, y: 210, note: 'Braking from 355 km/h down to 68 km/h.' },
      { num: 8, name: 'Variante Ascari', speed: '185 km/h', gear: '4th', x: 325, y: 224, note: 'High-speed chicane rewarding kerb stability.' },
      { num: 11, name: 'Parabolica', speed: '210 km/h', gear: '5th', x: 75, y: 235, note: 'Sweeping right-hander onto the Temple of Speed.' },
    ],
  },
  {
    id: 'spa',
    name: 'Circuit de Spa-Francorchamps',
    gp: 'Belgian Grand Prix',
    country: 'Belgium',
    city: 'Stavelot',
    lengthKm: 7.004,
    turns: 19,
    drsCount: 2,
    type: 'High-Speed',
    lapRecord: '1:44.701 (S. Pérez, 2024)',
    svgPath: 'M 80 215 L 180 215 L 210 165 L 255 125 L 385 95 Q 435 95 435 145 L 370 185 L 295 180 L 235 225 L 115 235 Z',
    drsZones: [
      { id: 1, name: 'Kemmel Straight (T4 → T5)', detection: 'Before Eau Rouge', length: '950m', path: 'M 262 123 L 376 97', detPt: [215, 162] },
      { id: 2, name: 'Pit Straight (T19 → T1)', detection: 'Before Bus Stop', length: '550m', path: 'M 92 215 L 170 215', detPt: [122, 232] },
    ],
    keyTurns: [
      { num: 3, name: 'Eau Rouge & Raidillon', speed: '305 km/h', gear: '8th', x: 228, y: 148, note: 'Iconic uphill compression sequence.' },
      { num: 5, name: 'Les Combes', speed: '125 km/h', gear: '3rd', x: 388, y: 98, note: 'Major slipstream overtaking zone.' },
      { num: 18, name: 'Bus Stop Chicane', speed: '70 km/h', gear: '2nd', x: 112, y: 230, note: 'Heavy braking zone before the finish line.' },
    ],
  },
  {
    id: 'madring',
    name: 'MADRING — Madrid Circuit',
    gp: 'Spanish Grand Prix (Madrid)',
    country: 'Spain',
    city: 'Madrid',
    lengthKm: 5.474,
    turns: 20,
    drsCount: 3,
    type: 'Street',
    lapRecord: 'New for 2026 Regulations',
    svgPath: 'M 65 200 L 215 200 Q 250 200 265 160 L 325 100 Q 380 75 425 115 Q 450 150 405 185 L 315 210 L 230 235 L 105 235 Q 55 235 65 200 Z',
    drsZones: [
      { id: 1, name: 'IFEMA Pit Straight (T20 → T1)', detection: 'Before T19', length: '760m', path: 'M 80 200 L 205 200', detPt: [92, 232] },
      { id: 2, name: 'Valdebebas Active Aero (T6 → T9)', detection: 'After T5', length: '830m', path: 'M 272 152 L 320 105', detPt: [255, 175] },
      { id: 3, name: 'Return Straight (T14 → T16)', detection: 'After Banked Turn', length: '790m', path: 'M 395 188 L 322 208', detPt: [428, 138] },
    ],
    keyTurns: [
      { num: 1, name: 'IFEMA Hairpin', speed: '95 km/h', gear: '2nd', x: 225, y: 196, note: 'Heavy braking into the pavilion complex.' },
      { num: 10, name: 'La Monumental (24% Banked)', speed: '250 km/h', gear: '6th', x: 426, y: 132, note: 'Signature 500m banked parabolic turn.' },
      { num: 16, name: 'Underpass Chicane', speed: '110 km/h', gear: '3rd', x: 232, y: 232, note: 'Tight passing zone before the final sector.' },
    ],
  },
  {
    id: 'losail',
    name: 'Lusail International Circuit',
    gp: 'Qatar Grand Prix',
    country: 'Qatar',
    city: 'Lusail',
    lengthKm: 5.419,
    turns: 16,
    drsCount: 1,
    type: 'High-Speed',
    lapRecord: '1:22.384 (L. Norris, 2024)',
    svgPath: 'M 65 205 L 285 205 Q 320 205 310 165 L 365 115 Q 425 95 430 145 L 355 185 L 235 235 L 95 235 Z',
    drsZones: [
      { id: 1, name: '1.068km Main Straight (T16 → T1)', detection: 'Before T16', length: '1,068m', path: 'M 80 205 L 274 205', detPt: [105, 232] },
    ],
    keyTurns: [
      { num: 1, name: 'Main Straight Right', speed: '115 km/h', gear: '3rd', x: 294, y: 198, note: 'Primary overtaking spot under the floodlights.' },
      { num: 12, name: 'Triple-Apex Right (T12–T14)', speed: '275 km/h', gear: '7th', x: 422, y: 148, note: 'Sustained 5G+ front-left tire load.' },
    ],
  },
  {
    id: 'yas_marina',
    name: 'Yas Marina Circuit',
    gp: 'Abu Dhabi Grand Prix',
    country: 'UAE',
    city: 'Abu Dhabi',
    lengthKm: 5.281,
    turns: 16,
    drsCount: 2,
    type: 'Permanent',
    lapRecord: '1:25.637 (K. Magnussen, 2024)',
    svgPath: 'M 75 205 L 210 205 L 265 110 L 425 110 L 425 160 L 285 170 L 255 235 L 95 235 Z',
    drsZones: [
      { id: 1, name: '1.2km Back Straight (T5 → T6)', detection: 'Before T5', length: '1,180m', path: 'M 275 110 L 414 110', detPt: [248, 138] },
      { id: 2, name: 'Secondary Straight (T7 → T9)', detection: 'Before T7', length: '820m', path: 'M 412 161 L 296 169', detPt: [425, 135] },
    ],
    keyTurns: [
      { num: 5, name: 'North Hairpin', speed: '75 km/h', gear: '2nd', x: 266, y: 114, note: 'Iconic title-decider hairpin.' },
      { num: 9, name: 'Mars Banked Corner', speed: '185 km/h', gear: '4th', x: 282, y: 174, note: 'Fast banked left-hander.' },
    ],
  },
];

const CURATED_NEWS = [
  {
    id: 'qatar-2026',
    title: 'FIA & Pirelli Enforce 25-Lap Maximum Stint Limit for 2026 Qatar GP',
    team: 'FIA / Pirelli',
    teamId: 'ferrari',
    category: 'Race Weekend',
    date: 'Nov 27, 2026',
    source: 'ApexGrid Wire',
    summary: 'Pirelli mandates a strict 25-lap tire cap for Sunday’s 57-lap Qatar Grand Prix, guaranteeing a flat-out two-stop race.',
    body: 'Following high-load kerb inspections at Lusail, Pirelli and the FIA have mandated a 25-lap maximum stint cap for Sunday night’s Qatar Grand Prix, triggering aggressive undercut strategies across the grid.',
  },
  {
    id: 'russell-2026',
    title: 'George Russell Leads 2026 Title Fight Heading Into Final Double-Header',
    team: 'Mercedes',
    teamId: 'mercedes',
    category: 'Championship',
    date: 'Nov 25, 2026',
    source: 'Paddock Insider',
    summary: 'With a 14-point advantage over Lando Norris, Mercedes leans on MGU-K efficiency for the Lusail Sprint weekend.',
    body: 'George Russell arrives in Qatar 14 points clear of Lando Norris with 58 points remaining across Qatar and Abu Dhabi.',
  },
  {
    id: 'haas-2026',
    title: 'Haas Extends Oliver Bearman Multi-Year Deal After Breakout 2026 Campaign',
    team: 'Haas F1 Team',
    teamId: 'haas',
    category: 'Driver Market',
    date: 'Nov 24, 2026',
    source: 'Paddock Insider',
    summary: 'Sitting P10 in the Drivers’ Championship with 84 points, Oliver Bearman commits his long-term future to Haas.',
    body: 'Haas F1 Team confirmed a multi-year extension for Oliver Bearman after a standout 2026 season.',
  },
];

const SAMPLE_STINTS = [
  { driver: 'VER', stints: [{ compound: 'MEDIUM', start: 1, end: 18 }, { compound: 'HARD', start: 19, end: 42 }, { compound: 'SOFT', start: 43, end: 57 }] },
  { driver: 'NOR', stints: [{ compound: 'MEDIUM', start: 1, end: 21 }, { compound: 'HARD', start: 22, end: 57 }] },
  { driver: 'LEC', stints: [{ compound: 'SOFT', start: 1, end: 15 }, { compound: 'MEDIUM', start: 16, end: 38 }, { compound: 'HARD', start: 39, end: 57 }] },
  { driver: 'RUS', stints: [{ compound: 'MEDIUM', start: 1, end: 24 }, { compound: 'HARD', start: 25, end: 57 }] },
];

// ============================================================================
// SHARED UI COMPONENTS
// ============================================================================
function DriverAvatar({ driver, teamColor = '#E10600', size = 'sm', headshots = {} }) {
  const [failed, setFailed] = useState(false);
  const code = (driver?.code || '').toUpperCase();
  const last = (driver?.familyName || '').toLowerCase();
  const url = headshots[code] || headshots[last] || DRIVER_PHOTO_URLS[code] || null;

  useEffect(() => setFailed(false), [url]);

  const sizes = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-9 h-9 text-[11px]',
    md: 'w-12 h-12 text-xs',
    xl: 'w-20 h-20 text-base',
  };

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-[#0B0D12] ${sizes[size] || sizes.sm}`}
      style={{ border: `2px solid ${teamColor}`, boxShadow: `0 0 12px ${teamColor}33` }}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={driver?.familyName || 'Driver'}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="font-mono font-black text-white">{code || 'F1'}</span>
      )}
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#0B0D12]/95 border border-[#2A3347] rounded-lg px-3 py-2 text-xs shadow-xl">
      <div className="font-bold text-white mb-1">{payload[0]?.payload?.fullName || label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex justify-between gap-4 font-mono text-[#CBD5E1]">
          <span>{p.name}</span>
          <span className="font-bold text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// MAIN FULL-STACK APPLICATION
// ============================================================================
export default function App() {
  const baseYear = Math.max(2026, new Date().getFullYear());
  const [availableSeasons, setAvailableSeasons] = useState(() => {
    const arr = [];
    for (let y = 2021; y <= baseYear; y++) arr.push(y);
    return arr;
  });

  const [season, setSeason] = useState(baseYear);
  const [activeTab, setActiveTab] = useState('overview');
  const [backendOnline, setBackendOnline] = useState(false);
  const [dataSource, setDataSource] = useState('cached');
  const [loading, setLoading] = useState(true);

  const [drivers, setDrivers] = useState(FALLBACK_2026.drivers);
  const [constructors, setConstructors] = useState(FALLBACK_2026.constructors);
  const [races, setRaces] = useState(FALLBACK_2026.races);
  const [headshots, setHeadshots] = useState({});

  // Race Center State
  const [selectedRound, setSelectedRound] = useState('1');
  const [raceResults, setRaceResults] = useState([]);
  const [qualifying, setQualifying] = useState([]);
  const [pitStops, setPitStops] = useState([]);
  const [raceSubTab, setRaceSubTab] = useState('results');
  const [loadingRace, setLoadingRace] = useState(false);

  // H2H State
  const [driverAId, setDriverAId] = useState('');
  const [driverBId, setDriverBId] = useState('');
  const [h2hTrend, setH2hTrend] = useState([]);

  // Telemetry State
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [stintRows, setStintRows] = useState(SAMPLE_STINTS);

  // Circuits & News State
  const [selectedCircuit, setSelectedCircuit] = useState(null);
  const [activeTurn, setActiveTurn] = useState(null);
  const [articles, setArticles] = useState(CURATED_NEWS);
  const [activeArticle, setActiveArticle] = useState(null);
  const [loadingNews, setLoadingNews] = useState(false);

  // Auto-Sync State
  const [autoSync, setAutoSync] = useState(true);
  const [lastSync, setLastSync] = useState(new Date());
  const [newSeasonBanner, setNewSeasonBanner] = useState(null);
  const lastSyncRef = useRef(Date.now());

  // 1. Check FastAPI backend health + latest season + driver headshots
  useEffect(() => {
    async function initBackend() {
      try {
        await fetchJson(`${API_BASE}/api/health`, 4000);
        setBackendOnline(true);

        const [latestRes, hsRes] = await Promise.allSettled([
          fetchJson(`${API_BASE}/api/seasons/latest`, 6000),
          fetchJson(`${API_BASE}/api/drivers/headshots`, 6000),
        ]);

        if (latestRes.status === 'fulfilled' && latestRes.value.latestSeason) {
          const ly = latestRes.value.latestSeason;
          setAvailableSeasons((prev) => (prev.includes(ly) ? prev : [...prev, ly].sort((a, b) => a - b)));
          if (ly > season) setNewSeasonBanner(ly);
        }
        if (hsRes.status === 'fulfilled' && hsRes.value.headshots) {
          setHeadshots(hsRes.value.headshots);
        }
      } catch {
        setBackendOnline(false);
      }
    }
    initBackend();
  }, [season]);

  // 2. Load Season Bundle (FastAPI first, Jolpica direct fallback second)
  const loadSeason = useCallback(async (yr, refresh = false) => {
    setLoading(true);
    try {
      const data = await fetchJson(`${API_BASE}/api/seasons/${yr}/bundle?refresh=${refresh}`, 8000);
      setBackendOnline(true);
      setDrivers(data.drivers?.length ? data.drivers : FALLBACK_2026.drivers);
      setConstructors(data.constructors?.length ? data.constructors : FALLBACK_2026.constructors);
      const rList = data.races?.length ? data.races : FALLBACK_2026.races;
      setRaces(rList);
      if (rList.length) setSelectedRound(String(rList[0].round));
      setDataSource(data.source || 'live');
    } catch {
      setBackendOnline(false);
      try {
        const [dRes, cRes, rRes] = await Promise.all([
          fetchJson(`${JOLPICA_BASE}/${yr}/driverStandings.json`),
          fetchJson(`${JOLPICA_BASE}/${yr}/constructorStandings.json`),
          fetchJson(`${JOLPICA_BASE}/${yr}.json`),
        ]);
        const dList = dRes?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings || FALLBACK_2026.drivers;
        const cList = cRes?.MRData?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || FALLBACK_2026.constructors;
        const rList = rRes?.MRData?.RaceTable?.Races || FALLBACK_2026.races;
        setDrivers(dList);
        setConstructors(cList);
        setRaces(rList);
        if (rList.length) setSelectedRound(String(rList[0].round));
        setDataSource('live');
      } catch {
        setDrivers(FALLBACK_2026.drivers);
        setConstructors(FALLBACK_2026.constructors);
        setRaces(FALLBACK_2026.races);
        setDataSource('fallback');
      }
    } finally {
      setLoading(false);
      setLastSync(new Date());
      lastSyncRef.current = Date.now();
    }
  }, []);

  useEffect(() => {
    loadSeason(season, false);
  }, [season, loadSeason]);

  // Auto-sync background refresh every 5 mins & on tab focus
  useEffect(() => {
    if (!autoSync) return;
    const id = setInterval(() => loadSeason(season, true), 5 * 60 * 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncRef.current > 2 * 60 * 1000) {
        loadSeason(season, true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [autoSync, season, loadSeason]);

  // 3. Load Race Center round details
  useEffect(() => {
    if (!selectedRound) return;
    let cancelled = false;
    async function loadRound() {
      setLoadingRace(true);
      try {
        const res = await fetchJson(`${API_BASE}/api/seasons/${season}/races/${selectedRound}`, 8000);
        if (cancelled) return;
        setRaceResults(res.results || []);
        setQualifying(res.qualifying || []);
        setPitStops(res.pitStops || []);
      } catch {
        try {
          const direct = await fetchJson(`${JOLPICA_BASE}/${season}/${selectedRound}/results.json`);
          if (!cancelled) {
            setRaceResults(direct?.MRData?.RaceTable?.Races?.[0]?.Results || []);
            setQualifying([]);
            setPitStops([]);
          }
        } catch {
          if (!cancelled) setRaceResults([]);
        }
      } finally {
        if (!cancelled) setLoadingRace(false);
      }
    }
    loadRound();
    return () => {
      cancelled = true;
    };
  }, [season, selectedRound]);

  // Default H2H drivers
  useEffect(() => {
    if (drivers.length >= 2) {
      setDriverAId(drivers[0].Driver.driverId);
      setDriverBId(drivers[1].Driver.driverId);
      setH2hTrend([]);
    }
  }, [drivers]);

  // Load OpenF1 sessions via backend
  useEffect(() => {
    if (season < 2023) return;
    fetchJson(`${API_BASE}/api/telemetry/sessions?year=${season}`, 7000)
      .then((res) => {
        const list = res.sessions || [];
        setSessions(list);
        if (list.length) setSelectedSession(String(list[list.length - 1].session_key));
      })
      .catch(() => setSessions([]));
  }, [season]);

  useEffect(() => {
    if (!selectedSession || season < 2023) return;
    fetchJson(`${API_BASE}/api/telemetry/stints?session_key=${selectedSession}`, 7000)
      .then((res) => {
        const rawStints = res.stints || [];
        const rawDrivers = res.drivers || [];
        if (!rawStints.length) return;
        const dMap = new Map(rawDrivers.map((d) => [d.driver_number, d.name_acronym || `#${d.driver_number}`]));
        const grouped = new Map();
        rawStints.forEach((s) => {
          const code = dMap.get(s.driver_number) || `#${s.driver_number}`;
          if (!grouped.has(code)) grouped.set(code, []);
          grouped.get(code).push({ compound: (s.compound || 'UNKNOWN').toUpperCase(), start: s.lap_start || 1, end: s.lap_end || 1 });
        });
        setStintRows(Array.from(grouped.entries()).slice(0, 10).map(([driver, stints]) => ({ driver, stints })));
      })
      .catch(() => setStintRows(SAMPLE_STINTS));
  }, [selectedSession, season]);

  const loadH2HChart = async () => {
    if (!driverAId || !driverBId) return;
    try {
      const res = await fetchJson(`${API_BASE}/api/seasons/${season}/h2h?driver1=${driverAId}&driver2=${driverBId}`);
      const mapB = new Map((res.driver2Races || []).map((r) => [r.round, parseInt(r.Results?.[0]?.position, 10) || null]));
      const dA = drivers.find((d) => d.Driver.driverId === driverAId);
      const dB = drivers.find((d) => d.Driver.driverId === driverBId);
      const kA = dA?.Driver?.code || 'A';
      const kB = dB?.Driver?.code || 'B';
      setH2hTrend(
        (res.driver1Races || []).map((r) => ({
          round: `R${r.round}`,
          fullName: r.raceName,
          [kA]: parseInt(r.Results?.[0]?.position, 10) || null,
          [kB]: mapB.get(r.round) || null,
        }))
      );
    } catch {
      setH2hTrend([]);
    }
  };

  const pullLiveNews = async () => {
    setLoadingNews(true);
    try {
      const res = await fetchJson(`${API_BASE}/api/news?refresh=true`, 8000);
      if (res.articles?.length) setArticles([...res.articles, ...CURATED_NEWS]);
    } catch {
      // Keep curated wire
    } finally {
      setLoadingNews(false);
    }
  };

  const driverChartData = useMemo(
    () =>
      drivers.slice(0, 10).map((d) => ({
        name: d.Driver.code || d.Driver.familyName.slice(0, 3).toUpperCase(),
        fullName: `${d.Driver.givenName} ${d.Driver.familyName}`,
        points: Number(d.points) || 0,
        color: getTeamColor(d.Constructors?.[0]?.constructorId, d.Constructors?.[0]?.name),
      })),
    [drivers]
  );

  const driverA = drivers.find((d) => d.Driver.driverId === driverAId) || drivers[0];
  const driverB = drivers.find((d) => d.Driver.driverId === driverBId) || drivers[1];

  const navTabs = [
    { id: 'overview', label: 'Season Overview', icon: Trophy },
    { id: 'races', label: 'Race Center', icon: Flag },
    { id: 'h2h', label: 'Head-to-Head', icon: Swords },
    { id: 'telemetry', label: 'Tire Telemetry', icon: Gauge },
    { id: 'circuits', label: 'Circuits & DRS', icon: MapPin },
    { id: 'news', label: 'Paddock News', icon: Newspaper },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D12] text-white">
      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-[#0B0D12]/95 backdrop-blur border-b border-[#1E2536]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#E10600] flex items-center justify-center shadow-lg shadow-[#E10600]/30">
              <Flag className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight">
                  APEX<span className="text-[#E10600]">GRID</span>
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
                    backendOnline
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  <Server className="w-3 h-3" />
                  {backendOnline ? `FastAPI Connected (${dataSource})` : 'Direct Fallback Mode'}
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#94A3B8]">Full-Stack F1 Hub • 2021–{availableSeasons[availableSeasons.length - 1]}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-[#131722] border border-[#23293A] rounded-xl p-1">
              {availableSeasons.map((yr) => (
                <button
                  key={yr}
                  onClick={() => setSeason(yr)}
                  className={`px-3 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                    season === yr ? 'bg-[#E10600] text-white' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
            <button
              onClick={() => setAutoSync((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer ${
                autoSync ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-[#131722] border-[#23293A] text-[#94A3B8]'
              }`}
            >
              Auto-Sync: {autoSync ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => loadSeason(season, true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#191F2E] hover:bg-[#23293A] text-xs font-mono cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#E10600]' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* NAV TABS */}
        <div className="border-t border-[#1C2233] max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
          {navTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                  activeTab === t.id ? 'border-[#E10600] text-white' : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 ${activeTab === t.id ? 'text-[#E10600]' : 'text-[#64748B]'}`} />
                {t.label}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] font-mono text-[#64748B] hidden md:inline">
            Synced {lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </header>

      {newSeasonBanner && newSeasonBanner !== season && (
        <div className="bg-[#E10600] text-white text-xs font-bold py-2 px-4 text-center flex items-center justify-center gap-3">
          <span>New F1 Season ({newSeasonBanner}) Detected!</span>
          <button
            onClick={() => {
              setSeason(newSeasonBanner);
              setNewSeasonBanner(null);
            }}
            className="px-3 py-0.5 rounded bg-white text-[#0B0D12] cursor-pointer"
          >
            Switch Now →
          </button>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#131722] border border-[#23293A] rounded-xl p-5 flex items-center gap-4">
                {drivers[0] && (
                  <DriverAvatar
                    driver={drivers[0].Driver}
                    teamColor={getTeamColor(drivers[0].Constructors?.[0]?.constructorId, drivers[0].Constructors?.[0]?.name)}
                    size="md"
                    headshots={headshots}
                  />
                )}
                <div>
                  <div className="text-[11px] uppercase text-[#94A3B8]">Drivers Leader ({season})</div>
                  <div className="text-lg font-bold">
                    {drivers[0] ? `${drivers[0].Driver.givenName} ${drivers[0].Driver.familyName}` : '—'}
                  </div>
                  <div className="text-xs font-mono text-emerald-400">
                    {drivers[0]?.points || 0} pts • {drivers[0]?.wins || 0} Wins
                  </div>
                </div>
              </div>

              <div className="bg-[#131722] border border-[#23293A] rounded-xl p-5">
                <div className="text-[11px] uppercase text-[#94A3B8]">Constructors Leader</div>
                <div className="text-lg font-bold mt-1">{constructors[0]?.Constructor?.name || '—'}</div>
                <div className="text-xs font-mono text-amber-400 mt-1">
                  {constructors[0]?.points || 0} pts • {constructors[0]?.wins || 0} Wins
                </div>
              </div>

              <div className="bg-[#131722] border border-[#23293A] rounded-xl p-5">
                <div className="text-[11px] uppercase text-[#94A3B8]">Season Calendar</div>
                <div className="text-lg font-bold font-mono mt-1">{races.length} Grands Prix</div>
                <button
                  onClick={() => setActiveTab('races')}
                  className="text-xs text-[#E10600] font-semibold mt-1 hover:underline cursor-pointer"
                >
                  Open Race Center →
                </button>
              </div>
            </div>

            <div className="bg-[#131722] border border-[#23293A] rounded-xl p-5">
              <h3 className="text-sm font-bold uppercase tracking-wider mb-4">Top 10 Drivers Championship Points</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={driverChartData} layout="vertical" margin={{ left: 0, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2536" horizontal={false} />
                    <XAxis type="number" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis dataKey="name" type="category" stroke="#64748B" tick={{ fill: '#FFF', fontSize: 11, fontFamily: 'monospace' }} width={42} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="points" radius={[0, 6, 6, 0]} barSize={18}>
                      {driverChartData.map((d, idx) => (
                        <Cell key={idx} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#131722] border border-[#23293A] rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-[#0F131D] border-b border-[#23293A] text-xs font-bold uppercase tracking-wider">
                {season} Driver Standings
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-[11px] uppercase text-[#94A3B8] border-b border-[#23293A]">
                    <tr>
                      <th className="py-2.5 px-4">Pos</th>
                      <th className="py-2.5 px-4">Driver</th>
                      <th className="py-2.5 px-4">Team</th>
                      <th className="py-2.5 px-4 text-right">Wins</th>
                      <th className="py-2.5 px-4 text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D2230]">
                    {drivers.map((d) => {
                      const c = getTeamColor(d.Constructors?.[0]?.constructorId, d.Constructors?.[0]?.name);
                      return (
                        <tr key={d.Driver.driverId} className="hover:bg-[#191F2E]">
                          <td className="py-2.5 px-4 font-mono font-bold text-[#94A3B8]">{d.position}</td>
                          <td className="py-2.5 px-4 flex items-center gap-3">
                            <DriverAvatar driver={d.Driver} teamColor={c} size="sm" headshots={headshots} />
                            <span className="font-semibold">
                              {d.Driver.givenName} {d.Driver.familyName}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-[#CBD5E1]">{d.Constructors?.[0]?.name}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-emerald-400">{d.wins}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold">{d.points}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'races' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-[#131722] border border-[#23293A] rounded-xl overflow-hidden max-h-[680px] overflow-y-auto">
              <div className="p-3.5 bg-[#0F131D] border-b border-[#23293A] text-xs font-bold uppercase">{season} Calendar</div>
              {races.map((r) => (
                <button
                  key={r.round}
                  onClick={() => setSelectedRound(String(r.round))}
                  className={`w-full text-left px-4 py-3 border-b border-[#1D2230] flex items-center justify-between cursor-pointer ${
                    String(r.round) === String(selectedRound) ? 'bg-[#E10600]/15 border-l-2 border-l-[#E10600]' : 'hover:bg-[#191F2E]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">R{r.round} • {r.raceName}</div>
                    <div className="text-[11px] text-[#94A3B8]">{formatDate(r.date)}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </button>
              ))}
            </div>

            <div className="lg:col-span-8 bg-[#131722] border border-[#23293A] rounded-xl overflow-hidden">
              <div className="p-4 bg-[#0F131D] border-b border-[#23293A] flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm">Round {selectedRound} Classification</div>
                <div className="flex gap-1 text-xs">
                  {['results', 'qualifying', 'pitstops'].map((t) => (
                    <button
                      key={t}
                      onClick={() => setRaceSubTab(t)}
                      className={`px-3 py-1 rounded-md capitalize cursor-pointer ${
                        raceSubTab === t ? 'bg-[#E10600] text-white' : 'bg-[#131722] text-[#94A3B8]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              {loadingRace ? (
                <div className="p-8 text-center text-xs text-[#94A3B8]">Loading round telemetry...</div>
              ) : raceSubTab === 'results' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-[11px] uppercase text-[#94A3B8] border-b border-[#23293A]">
                      <tr>
                        <th className="py-2.5 px-4">Pos</th>
                        <th className="py-2.5 px-4">Driver</th>
                        <th className="py-2.5 px-4">Team</th>
                        <th className="py-2.5 px-4">Time / Status</th>
                        <th className="py-2.5 px-4 text-right">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D2230]">
                      {raceResults.map((r, i) => (
                        <tr key={i} className="hover:bg-[#191F2E]">
                          <td className="py-2.5 px-4 font-mono font-bold">{r.position}</td>
                          <td className="py-2.5 px-4 flex items-center gap-2.5">
                            <DriverAvatar
                              driver={r.Driver}
                              teamColor={getTeamColor(r.Constructor?.constructorId, r.Constructor?.name)}
                              size="xs"
                              headshots={headshots}
                            />
                            <span className="font-semibold">{r.Driver?.givenName} {r.Driver?.familyName}</span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-[#CBD5E1]">{r.Constructor?.name}</td>
                          <td className="py-2.5 px-4 font-mono text-xs text-[#CBD5E1]">{r.Time?.time || r.status}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold">{r.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : raceSubTab === 'qualifying' ? (
                <div className="p-4 text-xs font-mono space-y-2">
                  {qualifying.length === 0 ? (
                    <div className="text-[#94A3B8]">No qualifying data available for this round.</div>
                  ) : (
                    qualifying.map((q) => (
                      <div key={q.Driver?.driverId} className="flex justify-between border-b border-[#1D2230] py-2">
                        <span>P{q.position} {q.Driver?.familyName}</span>
                        <span className="text-emerald-400">Q3: {q.Q3 || q.Q2 || q.Q1 || '—'}</span>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="p-4 text-xs font-mono space-y-2">
                  {pitStops.length === 0 ? (
                    <div className="text-[#94A3B8]">No pit stop data available for this round.</div>
                  ) : (
                    pitStops.slice(0, 25).map((p, idx) => (
                      <div key={idx} className="flex justify-between border-b border-[#1D2230] py-2">
                        <span className="capitalize">{p.driverId} (Lap {p.lap})</span>
                        <span className="text-amber-400">{p.duration}s</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'h2h' && driverA && driverB && (
          <div className="space-y-6">
            <div className="bg-[#131722] border border-[#23293A] rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <select
                value={driverA.Driver.driverId}
                onChange={(e) => setDriverAId(e.target.value)}
                className="w-full sm:w-5/12 bg-[#0B0D12] border border-[#23293A] rounded-lg px-3 py-2 text-sm"
              >
                {drivers.map((d) => (
                  <option key={d.Driver.driverId} value={d.Driver.driverId}>
                    {d.Driver.givenName} {d.Driver.familyName}
                  </option>
                ))}
              </select>
              <span className="font-black text-[#E10600]">VS</span>
              <select
                value={driverB.Driver.driverId}
                onChange={(e) => setDriverBId(e.target.value)}
                className="w-full sm:w-5/12 bg-[#0B0D12] border border-[#23293A] rounded-lg px-3 py-2 text-sm"
              >
                {drivers.map((d) => (
                  <option key={d.Driver.driverId} value={d.Driver.driverId}>
                    {d.Driver.givenName} {d.Driver.familyName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[driverA, driverB].map((d) => {
                const c = getTeamColor(d.Constructors?.[0]?.constructorId, d.Constructors?.[0]?.name);
                return (
                  <div key={d.Driver.driverId} className="bg-[#131722] border border-[#23293A] rounded-xl p-5 flex items-center gap-4">
                    <DriverAvatar driver={d.Driver} teamColor={c} size="xl" headshots={headshots} />
                    <div>
                      <div className="text-xs font-mono" style={{ color: c }}>{d.Constructors?.[0]?.name}</div>
                      <div className="text-xl font-black">{d.Driver.givenName} {d.Driver.familyName}</div>
                      <div className="text-xs font-mono text-[#CBD5E1] mt-1">
                        P{d.position} • {d.points} pts • {d.wins} Wins
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#131722] border border-[#23293A] rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-bold uppercase">Race-by-Race Finish Comparison</h4>
                <button
                  onClick={loadH2HChart}
                  className="px-3.5 py-2 rounded-lg bg-[#E10600] text-xs font-bold cursor-pointer"
                >
                  Load Season H2H via FastAPI
                </button>
              </div>
              {h2hTrend.length > 0 && (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={h2hTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E2536" />
                      <XAxis dataKey="round" stroke="#64748B" />
                      <YAxis reversed domain={[1, 20]} stroke="#64748B" />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line type="monotone" dataKey={driverA.Driver.code || 'A'} stroke="#3671C6" strokeWidth={2.5} />
                      <Line type="monotone" dataKey={driverB.Driver.code || 'B'} stroke="#FF8000" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'telemetry' && (
          <div className="bg-[#131722] border border-[#23293A] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold uppercase flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#E10600]" /> Tire Compound Stint Timeline ({season})
              </h3>
              {sessions.length > 0 && (
                <select
                  value={selectedSession}
                  onChange={(e) => setSelectedSession(e.target.value)}
                  className="bg-[#0B0D12] border border-[#23293A] rounded-lg px-3 py-1.5 text-xs"
                >
                  {sessions.map((s) => (
                    <option key={s.session_key} value={s.session_key}>
                      {s.country_name} — {s.location}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="space-y-2.5">
              {stintRows.map((row) => (
                <div key={row.driver} className="flex items-center gap-3">
                  <span className="w-12 font-mono text-xs font-bold">{row.driver}</span>
                  <div className="flex-1 h-7 bg-[#0B0D12] rounded-lg overflow-hidden flex border border-[#1E2536]">
                    {row.stints.map((s, idx) => {
                      const laps = Math.max(1, s.end - s.start + 1);
                      const bg = TIRE_COLORS[s.compound] || TIRE_COLORS.UNKNOWN;
                      return (
                        <div
                          key={idx}
                          style={{ width: `${(laps / 57) * 100}%`, backgroundColor: bg }}
                          className={`h-full flex items-center justify-center text-[10px] font-mono font-black border-r border-[#0B0D12] ${
                            s.compound === 'HARD' || s.compound === 'MEDIUM' ? 'text-[#0B0D12]' : 'text-white'
                          }`}
                        >
                          {s.compound[0]} ({laps}L)
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'circuits' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CIRCUITS_DB.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedCircuit(c);
                    setActiveTurn(c.keyTurns[0]);
                  }}
                  className="bg-[#131722] border border-[#23293A] hover:border-[#E10600] rounded-xl p-5 cursor-pointer transition-colors"
                >
                  <div className="flex justify-between text-[11px] font-mono mb-2">
                    <span className="text-[#94A3B8]">{c.type}</span>
                    <span className="text-emerald-400 font-bold">{c.drsCount} DRS Zones</span>
                  </div>
                  <h4 className="font-bold text-base">{c.name}</h4>
                  <p className="text-xs text-[#94A3B8]">{c.city}, {c.country} • {c.turns} Turns</p>
                  <svg viewBox="0 0 500 280" className="w-full h-24 my-3 bg-[#0B0D12] rounded-lg p-2">
                    <path d={c.svgPath} fill="none" stroke="#475569" strokeWidth="8" strokeLinecap="round" />
                    {c.drsZones.map((z) => (
                      <path key={z.id} d={z.path} fill="none" stroke="#10B981" strokeWidth="9" strokeLinecap="round" />
                    ))}
                  </svg>
                </div>
              ))}
            </div>

            {selectedCircuit && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedCircuit(null)}>
                <div className="bg-[#0F131D] border border-[#23293A] rounded-2xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-between items-center">
                    <h3 className="text-xl font-black">{selectedCircuit.name}</h3>
                    <button onClick={() => setSelectedCircuit(null)} className="p-2 bg-[#191F2E] rounded-lg cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <svg viewBox="0 0 500 280" className="w-full h-64 bg-[#0B0D12] rounded-xl">
                    <path d={selectedCircuit.svgPath} fill="none" stroke="#334155" strokeWidth="10" strokeLinecap="round" />
                    {selectedCircuit.drsZones.map((z) => (
                      <path key={z.id} d={z.path} fill="none" stroke="#10B981" strokeWidth="7" strokeLinecap="round" />
                    ))}
                    {selectedCircuit.keyTurns.map((t) => (
                      <g key={t.num} onClick={() => setActiveTurn(t)} className="cursor-pointer">
                        <circle cx={t.x} cy={t.y} r="12" fill={activeTurn?.num === t.num ? '#E10600' : '#131722'} stroke="#E10600" strokeWidth="2" />
                        <text x={t.x} y={t.y + 4} textAnchor="middle" fill="#FFF" fontSize="10" fontFamily="monospace">T{t.num}</text>
                      </g>
                    ))}
                  </svg>
                  {activeTurn && (
                    <div className="p-3.5 rounded-xl bg-[#131722] border border-[#E10600]/40 text-xs">
                      <span className="font-mono font-bold text-[#E10600]">T{activeTurn.num} {activeTurn.name}:</span> {activeTurn.note} ({activeTurn.speed}, {activeTurn.gear})
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'news' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between bg-[#131722] border border-[#23293A] rounded-xl p-4">
              <div>
                <h3 className="font-bold text-base">Paddock News Wire</h3>
                <p className="text-xs text-[#94A3B8]">Fetches live Motorsport.com RSS directly from FastAPI with zero CORS limits.</p>
              </div>
              <button
                onClick={pullLiveNews}
                disabled={loadingNews}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E10600] text-xs font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingNews ? 'animate-spin' : ''}`} />
                {loadingNews ? 'Syncing...' : 'Pull Live RSS'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {articles.map((a) => (
                <article
                  key={a.id}
                  onClick={() => setActiveArticle(a)}
                  className="bg-[#131722] border border-[#23293A] hover:border-[#E10600] rounded-xl p-5 cursor-pointer"
                >
                  <div className="text-[11px] font-mono text-[#E10600] mb-1">{a.team} • {a.date}</div>
                  <h4 className="font-bold text-sm leading-snug">{a.title}</h4>
                  <p className="text-xs text-[#94A3B8] mt-2 line-clamp-3">{a.summary}</p>
                </article>
              ))}
            </div>
            {activeArticle && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setActiveArticle(null)}>
                <div className="bg-[#0F131D] border border-[#23293A] rounded-2xl max-w-2xl w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-between items-start gap-4">
                    <h3 className="text-lg font-black">{activeArticle.title}</h3>
                    <button onClick={() => setActiveArticle(null)} className="p-2 bg-[#191F2E] rounded-lg cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">{activeArticle.body || activeArticle.summary}</p>
                  {activeArticle.link && (
                    <a
                      href={activeArticle.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#E10600] font-bold hover:underline"
                    >
                      Read Full Report <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
