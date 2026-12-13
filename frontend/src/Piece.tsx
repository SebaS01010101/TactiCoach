import type { Color, PieceSymbol } from "chess.js";
const silhouettes = {
  r: "M12 47L17 42V25L11 20V10H20V16H27V10H37V16H44V10H53V20L47 25V42L52 47Z",
  n: "M12 47Q13 42 25 36Q34 31 32 22L26 28L16 32L13 36L6 30L10 22L21 12L20 5L29 10L36 5L37 11Q54 16 51 47Z",
  p: "M16 48C16 40 23 40 24 32Q16 27 20 20Q23 14 26 14A7 7 0 1 1 38 14Q41 14 44 20Q48 27 40 32C41 40 48 40 48 48Z",
  k: "M16 48L14 37Q0 10 21 16L28 21L26 14H30V10H26V6H30V2H34V6H38V10H34V14H38L36 21L43 16Q64 10 50 37L48 48Z",
  q: "M16 48L7 19L20 31L19 13L28 29L32 9L36 29L45 13L44 31L57 19L48 48Z",
  b: "M14 47L21 40Q10 27 22 17L29 10A4 4 0 1 1 35 10L39 14L29 25L32 28L43 18Q53 29 43 40L50 47Z",
};
const details = {
  r: "M18 25H46M18 41H46",
  n: "M18 22L21 20M35 16Q46 21 44 40M11 29L12 28",
  p: "M24 33Q32 35 40 33",
  k: "M17 36Q32 31 47 36M18 41Q32 36 46 41M32 32V23",
  q: "M16 39Q32 35 48 39M17 43Q32 39 47 43",
  b: "M22 40H42M23 35H41",
};
export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const black = color === "b";
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill={black ? "#232333" : "#fffefc"}
      stroke="#151525"
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={silhouettes[type]} />
      {type === "q" &&
        [
          [7, 17],
          [18, 11],
          [32, 7],
          [46, 11],
          [57, 17],
        ].map(([x, y]) => <circle key={x} cx={x} cy={y} r={3.3} />)}
      <path
        d={
          type === "p"
            ? "M16 48H48L52 54V56H12V54Z"
            : "M14 47H50Q54 47 55 54V56H9V54Q10 47 14 47Z"
        }
      />
      <path
        d={details[type]}
        stroke={black ? "#efeef8" : "#151525"}
        fill="none"
        strokeWidth="2"
      />
      {black && type !== "p" && (
        <path d="M15 48H49" stroke="#efeef8" strokeWidth="1.8" />
      )}
    </svg>
  );
}
