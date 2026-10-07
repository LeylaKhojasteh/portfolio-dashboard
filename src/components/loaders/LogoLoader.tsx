"use client";

import { useEffect, useState, type CSSProperties } from "react";
import "./LogoLoader.css";

type LogoLoaderProps = {
  loading?: boolean;
  fullscreen?: boolean;
  size?: number;
  background?: string;
  label?: string;
};

/** Display while essential app data is loading; release it as soon as ready. */
export default function LogoLoader({ loading = true, fullscreen = true, size = 80, background = "#faf9f6", label = "در حال بارگذاری" }: LogoLoaderProps) {
  const [visible, setVisible] = useState(loading);
  useEffect(() => {
    if (loading) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVisible(true);
      return;
    }
    const timeout = window.setTimeout(() => setVisible(false), 240);
    return () => window.clearTimeout(timeout);
  }, [loading]);
  if (!loading && !visible) return null;
  const style = { "--loader-size": `${size}px`, "--loader-bg": background } as CSSProperties;
  return (
    <div role="status" aria-label={label} style={style} className={`logo-loader${fullscreen ? " logo-loader--fullscreen" : ""}${!loading ? " logo-loader--exiting" : ""}`}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="-7 -7 74 74" fill="none" className="logo-loader__mark" aria-hidden="true"><g className="logo-loader__piece logo-loader__piece--red"><path fill="#9f4c4c" fillRule="evenodd" d="M550,842c-0.474,6.588-4.111,13.6-7.5,18L524,842h26Z" transform="translate(-490 -810)"/></g><g className="logo-loader__piece logo-loader__piece--green"><path fill="#6e8a51" fillRule="evenodd" d="M538.432,863.732A30.047,30.047,0,0,1,490,839.92c0-15.7,11.48-28.536,28-29.92v32Z" transform="translate(-490 -810)"/></g><g className="logo-loader__piece logo-loader__piece--gold"><path fill="#bf873e" fillRule="evenodd" d="M522,810a30.058,30.058,0,0,1,28,28H522V810Z" transform="translate(-490 -810)"/></g></svg>
    </div>
  );
}
