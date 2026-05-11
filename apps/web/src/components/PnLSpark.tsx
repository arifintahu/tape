export function PnLSpark({
  width = 320,
  height = 60,
  seed = 0,
}: {
  width?: number;
  height?: number;
  seed?: number;
}) {
  const pts: number[] = [];
  let v = 8000;
  // Deterministic curve so SSR + client render match.
  for (let i = 0; i < 30; i++) {
    v += Math.sin((i + seed) * 0.7) * 180 + 200 + (i > 20 ? i * 30 : 0);
    pts.push(v);
  }
  const max = Math.max(...pts);
  const min = Math.min(...pts);
  const path = pts
    .map((p, i) => {
      const x = (i / (pts.length - 1)) * width;
      const y = height - ((p - min) / (max - min)) * height;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const area = `${path} L${width} ${height} L0 ${height} Z`;
  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        preserveAspectRatio="none"
        style={{ display: 'block' }}
      >
        <defs>
          <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#spark-grad)" />
        <path d={path} stroke="var(--accent)" strokeWidth="1.4" fill="none" />
      </svg>
      <div
        className="mono up"
        style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--ink-3)', marginTop: 6 }}
      >
        <span>30d ago</span>
        <span>today</span>
      </div>
    </div>
  );
}
