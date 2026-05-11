'use client';

import { useEffect, useRef } from 'react';

export function PhoneShell({
  children,
  dark,
  scroll = 0,
}: {
  children: React.ReactNode;
  dark?: boolean;
  scroll?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (ref.current && scroll) ref.current.scrollTop = scroll;
  }, [scroll]);
  const ink = dark ? '#F1ECDF' : '#14110C';
  return (
    <div
      style={{
        width: 402,
        height: 874,
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--bg)',
        borderRadius: 36,
        boxShadow: '0 8px 28px rgba(0,0,0,0.16), 0 0 0 1px rgba(0,0,0,0.06)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 50,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '18px 28px 0',
          pointerEvents: 'none',
        }}
      >
        <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: ink }}>9:41</span>
        <span className="mono" style={{ fontSize: 11, color: ink, opacity: 0.7 }}>tape</span>
      </div>
      <div
        style={{
          position: 'absolute',
          top: 11,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 110,
          height: 32,
          borderRadius: 24,
          background: '#000',
          zIndex: 40,
        }}
      />
      <div ref={ref} style={{ height: '100%', overflow: 'auto' }}>
        {children}
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 8,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 134,
          height: 5,
          borderRadius: 100,
          background: ink,
          opacity: 0.85,
          zIndex: 40,
        }}
      />
    </div>
  );
}
