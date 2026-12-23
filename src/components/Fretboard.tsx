const STRINGS = [14, 34, 54, 74, 94, 114];
const FRETS = [20, 140, 253, 360, 461, 556, 646, 731, 780];
const NOTES = [
  [80, 94],
  [196, 74],
  [306, 54],
  [410, 74],
  [508, 34],
  [601, 54],
  [688, 14],
] as const;

// Decoration only. The playable fretboard is milestone 1.
export function Fretboard() {
  return (
    <svg className="fretboard" viewBox="0 0 800 128" aria-hidden="true">
      {FRETS.map((x) => (
        <path key={x} className="fret" d={`M${x} 8V120`} />
      ))}
      {STRINGS.map((y, index) => (
        <path key={y} className="string" strokeWidth={1 + index * 0.35} d={`M0 ${y}H800`} />
      ))}
      {NOTES.map(([x, y]) => (
        <circle key={x} className="note" cx={x} cy={y} r="8" />
      ))}
    </svg>
  );
}
