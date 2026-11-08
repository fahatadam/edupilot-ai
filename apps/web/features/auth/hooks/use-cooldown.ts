'use client';
import { useEffect, useRef, useState } from 'react';

export function useCooldown(initialSeconds = 0) {
  const [remaining, setRemaining] = useState(initialSeconds);
  const availableAt = useRef(0);
  useEffect(() => {
    availableAt.current = Date.now() + initialSeconds * 1000;
    const timer = window.setInterval(
      () => setRemaining(Math.max(0, Math.ceil((availableAt.current - Date.now()) / 1000))),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [initialSeconds]);
  const startCooldown = (seconds: number) => {
    availableAt.current = Date.now() + seconds * 1000;
    setRemaining(seconds);
  };
  return { remaining, startCooldown };
}
