import Image from "next/image";
export function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" fill="none">
      <g stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        {[10, 18, 27, 18, 10].map((height, i) => (
          <path key={i} d={`M${4 + i * 7} ${18 + height / 2} l3 -${height}`} />
        ))}
      </g>
    </svg>
  );
}
export function Artwork({ variant = 0 }: { variant?: number }) {
  return (
    <Image
      unoptimized
      src={`/art/routine-${variant % 3}.webp`}
      className={`art art-${variant % 3}`}
      width={960}
      height={312}
      alt=""
    />
  );
}
