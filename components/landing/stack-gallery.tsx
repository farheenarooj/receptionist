"use client";
import * as React from "react";

const cards = [
  ["01 · Discover", "Soft modernism", "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85"],
  ["02 · Shape", "Material harmony", "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=85"],
  ["03 · Refine", "Quiet character", "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85"],
  ["04 · Reveal", "Made to stay", "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85"],
  ["05 · Layer", "Light and texture", "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85"],
  ["06 · Belong", "A room with soul", "https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1200&q=85"],
];

export function StackGallery() {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState(0);
  React.useEffect(() => {
    const update = () => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.72 - rect.top) / Math.max(1, rect.height - window.innerHeight * 0.35)));
      setActive(Math.min(cards.length - 1, Math.floor(progress * cards.length)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  return <div ref={stageRef} className="xyz-stack-stage">
    <div className="xyz-stack-side"><span>Our process</span><strong>Six considered steps, one compact story.</strong><small>{String(active + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")} <em>{cards[active][0].split(" · ")[1]}</em></small></div>
    <div className="xyz-stack-frame">
      {cards.map(([step, title, image], index) => <article key={step} className={`xyz-stack-card ${index === active ? "is-active" : ""}`} style={{ zIndex: cards.length - index }}><img src={image} alt={title} /><div className="xyz-stack-caption"><span>{step}</span><h3>{title}</h3><p>Designed with intention.</p></div></article>)}
    </div>
  </div>;
}
