import type { ReactNode } from "react";

export function PageHero({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <section className="am-page-hero">
      <div className="am-page-hero-inner">
        <p className="am-eyebrow">{kicker}</p>
        <h1>{title}</h1>
        {children && <div className="am-page-intro">{children}</div>}
      </div>
    </section>
  );
}
