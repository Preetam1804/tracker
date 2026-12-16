/**
 * Shared Ascent 180 app-icon artwork, rendered to PNG at runtime via
 * next/og ImageResponse (icon.tsx / apple-icon.tsx / icons route).
 * Keeping icons as code means no binary assets in the repo.
 * Coordinates are in a 512 viewBox with maskable safe-zone padding.
 */
export function AppIconArtwork() {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="512" height="512" fill="#0b1512" />
      {/* Sun */}
      <circle cx="382" cy="132" r="44" fill="#fbbf24" />
      {/* Back ridge */}
      <polygon points="66,452 196,212 316,452" fill="#173442" />
      {/* Main peak */}
      <polygon points="106,462 266,118 426,462" fill="#104030" />
      {/* Snow cap */}
      <polygon
        points="228,182 266,118 304,182 284,160 266,182 248,160"
        fill="#edf5f0"
      />
      {/* Summit flag */}
      <line x1="266" y1="118" x2="266" y2="64" stroke="#edf5f0" strokeWidth="7" />
      <polygon points="266,64 330,76 266,90" fill="#f59e0b" />
      {/* Twin trails: amber = Preetam, sky = Rahitya */}
      {[
        [140, 452],
        [162, 388],
        [184, 324],
        [206, 260],
        [228, 202],
      ].map(([cx, cy]) => (
        <circle key={`a-${cx}`} cx={cx} cy={cy} r="11" fill="#fbbf24" />
      ))}
      {[
        [392, 452],
        [370, 388],
        [348, 324],
        [326, 260],
        [304, 202],
      ].map(([cx, cy]) => (
        <circle key={`b-${cx}`} cx={cx} cy={cy} r="11" fill="#38bdf8" />
      ))}
    </svg>
  );
}
