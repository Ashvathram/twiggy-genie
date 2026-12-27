import type { Diet } from "@/lib/profile";

// The square marks printed on food packets in India: a dot in green for veg,
// and a triangle in brown for non-veg.
export function DietMark({ diet }: { diet: Diet }) {
  const colour = {
    veg: "#1b7f3b",
    jain: "#1b7f3b",
    eggetarian: "#c98a00",
    nonveg: "#8c3b1f",
  }[diet];
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="14"
        height="14"
        fill="white"
        stroke={colour}
        strokeWidth="1.5"
      />
      {diet === "nonveg" ? (
        <path d="M8 4l4.2 7.5H3.8z" fill={colour} />
      ) : (
        <circle cx="8" cy="8" r="3.4" fill={colour} />
      )}
    </svg>
  );
}
