import { cn } from "@/lib/utils";

const GREY = [
  "M186.2 116.2L173.8 128.0L173.8 128.5L215.0 129.5L217.2 132.0L217.0 142.2L216.5 142.8L210.0 142.8L205.5 144.2L201.2 149.5L200.5 152.5L200.5 158.8L201.2 161.5L203.5 165.2L205.8 167.0L209.2 168.5L216.2 168.5L217.2 169.2L217.2 193.5L215.8 195.2L214.2 196.2L190.0 196.0L146.2 151.2L136.0 159.2L135.2 160.5L183.5 211.5L184.5 212.0L216.0 212.0L219.8 211.2L223.0 209.5L227.0 206.0L229.2 202.2L230.5 198.8L230.8 169.2L232.0 168.5L233.8 168.5L233.8 166.8L209.2 166.2L206.5 164.5L203.5 161.0L202.8 157.0L203.0 152.0L204.5 148.8L206.8 146.5L211.5 144.8L233.5 144.8L233.8 143.2L233.2 142.8L231.5 142.8L230.5 141.0L230.8 125.5L230.2 123.0L227.2 118.5L225.8 117.5L221.8 116.2Z",
  "M214.5 78.5L212.0 76.2L209.5 75.2L204.5 75.2L203.0 76.0L193.8 77.5L188.2 79.2L186.2 79.2L184.0 80.2L168.5 83.2L162.0 85.2L146.8 88.2L136.0 91.2L124.5 93.2L118.5 95.2L102.8 98.2L96.5 100.2L94.8 100.2L93.2 101.0L84.8 102.5L83.0 103.2L81.0 103.2L78.8 104.2L76.8 104.2L72.8 105.5L72.8 211.5L73.2 212.0L98.2 212.0L124.5 187.8L124.5 187.0L115.0 176.5L90.8 197.2L89.8 197.8L88.8 197.2L88.8 111.8L89.8 110.5L92.2 110.2L93.8 109.5L96.2 109.5L97.5 108.8L100.2 108.5L109.5 106.0L115.2 105.2L116.5 104.5L119.0 104.5L121.2 103.5L123.2 103.5L124.5 102.8L132.0 101.0L137.8 100.2L139.2 99.5L141.5 99.5L147.8 97.5L160.0 95.2L161.5 94.5L163.8 94.5L166.0 93.5L168.0 93.5L169.2 92.8L172.0 92.5L180.2 90.2L186.2 89.5L187.5 88.8L190.5 88.5L192.5 87.5L194.2 87.5L202.8 85.2L205.5 85.5L207.0 86.8L207.5 88.2L207.5 100.0L206.5 101.2L187.2 102.8L185.8 103.2L180.5 103.2L175.2 104.2L170.2 104.2L166.2 105.2L161.0 105.2L156.2 106.2L152.0 106.2L148.2 107.0L129.2 108.5L127.0 109.2L122.8 109.2L119.0 110.2L115.5 110.2L113.2 111.0L107.8 111.5L115.0 111.8L148.2 110.2L165.2 110.2L172.5 109.5L189.5 109.5L201.8 108.5L216.0 108.2L216.0 82.8Z",
];
const GOLD = [
  "M176.0 116.2L151.2 116.2L93.8 166.5L93.8 186.2L95.0 186.2L114.0 169.8L115.8 169.2L153.8 211.8L154.8 212.2L175.0 212.0L170.5 206.2L127.8 159.5L127.5 158.2L176.0 116.8Z",
];

const CSS = `
.kw-p{stroke-dasharray:1 1;stroke-dashoffset:1;fill-opacity:0;animation:kw-draw 2.8s ease-in-out infinite}
.kw-d{fill-opacity:0;animation:kw-dot 2.8s ease-in-out infinite}
@keyframes kw-draw{
0%{stroke-dashoffset:1;stroke-opacity:1;fill-opacity:0}
52%{stroke-dashoffset:0;stroke-opacity:1;fill-opacity:0}
68%{stroke-dashoffset:0;stroke-opacity:0;fill-opacity:1}
88%{stroke-dashoffset:0;stroke-opacity:0;fill-opacity:1}
100%{stroke-dashoffset:0;stroke-opacity:0;fill-opacity:0}
}
@keyframes kw-dot{
0%,60%{fill-opacity:0}
72%,88%{fill-opacity:1}
100%{fill-opacity:0}
}
`;

export function LogoLoader({ size = 88, label = "กำลังโหลด", className }: { size?: number; label?: string; className?: string }) {
  return (
    <span role="status" aria-label={label} className={cn("inline-block", className)} data-testid="logo-loader">
      <svg width={size} height={size} viewBox="43 33 220 220" aria-hidden>
        <style>{CSS}</style>
        <rect x="43" y="33" width="220" height="220" rx="46" fill="#13704C" />
        <g strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          {GREY.map((d, i) => (
            <path key={`g${i}`} className="kw-p" d={d} pathLength={1} fill="#D9D9D9" stroke="#F6F3EA" />
          ))}
          {GOLD.map((d, i) => (
            <path key={`k${i}`} className="kw-p" d={d} pathLength={1} fill="#C9A75B" stroke="#F2C14E" />
          ))}
        </g>
        <circle className="kw-d" cx="216" cy="155.7" r="5" fill="#C9A75B" />
      </svg>
    </span>
  );
}