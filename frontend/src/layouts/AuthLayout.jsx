import { Leaf, ScanLine, Sprout, ClipboardCheck, ChartNoAxesCombined } from "lucide-react";

const features = [
  [ScanLine, "Intelligent Disease Detection", "Identify potential crop diseases through AI-assisted image analysis."],
  [Sprout, "Crop Health Assessment", "Understand visible symptoms and assess the severity of plant health conditions."],
  [ClipboardCheck, "Actionable Recommendations", "Explore relevant treatment options and preventive agricultural practices."],
  [ChartNoAxesCombined, "Personal Analytics Workspace", "Track previous analyses and monitor crop health findings through your personal dashboard."],
];

function FieldIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 800 440" className="pointer-events-none absolute bottom-0 right-0 w-full text-emerald-200 max-md:w-52" fill="none" stroke="currentColor">
      <g opacity=".17">
        {Array.from({length: 19}, (_, i) => (
          <path key={i} d={`M-10 ${340+i*7} Q220 ${355+i*2} 470 ${455+i*7} M${60+i*34} 460 Q${410+i*14} ${338+i*6} 815 ${335+i*7}`} />
        ))}
      </g>
      {[[702,430,-17,0.73],[710,450,11,1],[770,445,26,0.8]].map(([x,y,angle,size]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} opacity=".23" strokeWidth="1.6">
          <path d="M0 0 Q-6 -160 0 -318 M0 -66 Q-58 -160 -106 -161 Q-58 -130 0 -66 M0 -112 Q44 -198 91 -211 Q34 -167 0 -112" />
          {Array.from({length: 8}, (_, i) => [-1,1].map(side=>(
            <path key={side+":"+i} transform={`translate(0 ${-183-i*16+side*3}) scale(${side} 1)`}
              d="M0 0 Q-1 -18 21 -32 Q18 -12 0 0 M21 -32 L35 -64" fill="currentColor" fillOpacity=".25" />
          )))}
          <path d="M0 -310 Q-13 -333 0 -359 Q13 -333 0 -310 L0 -390" />
        </g>
      ))}
    </svg>
  );
}

export default function AuthLayout({ children, register }) {
  return (
    <main data-page={register ? "register" : "login"} className="grid min-h-dvh bg-[#f8faf7] md:grid-cols-2 lg:grid-cols-[55%_45%]">
      <section className="auth-intro relative isolate flex flex-col justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top_right,#185840,#103d2d_50%,#092d21)] px-6 py-6 text-white md:px-[4vw] md:py-12 lg:px-[6vw] lg:pb-24">
        <FieldIllustration />
        <div className="relative mx-auto w-full max-w-[630px]">
          <div className="flex items-center gap-3">
            <Leaf aria-hidden="true" className="size-10 rounded-xl bg-emerald-400/15 p-2 text-emerald-300 ring-1 ring-emerald-200/20 md:size-12 md:p-2.5" />
            <div>
              <p className="text-xl font-bold tracking-tight md:text-2xl">Eye Vision</p>
              <p className="text-[9px] font-semibold tracking-[.17em] text-emerald-200 md:text-[10px]">PRECISION CROP INTELLIGENCE</p>
            </div>
          </div>
          <p className="mt-[clamp(2.5rem,7vh,6rem)] hidden items-center gap-2.5 text-sm font-semibold text-emerald-200 md:flex">
            <span className="h-px w-7 bg-emerald-300" />AI-Powered Precision Agriculture
          </p>
          <h2 className="mt-5 text-[clamp(1.5rem,6vw,2rem)] font-bold leading-[1.11] tracking-[-.045em] md:text-[clamp(2rem,4.2vw,4.5rem)]">
            Healthier Crops. <span className="block text-[#9ce6b9]">Smarter Decisions.</span>
          </h2>
          <p className="mt-3 max-w-[34rem] text-sm leading-relaxed text-emerald-50/90 md:mt-5 lg:text-base">
            <span className="md:hidden">Analyze crop photos with AI to spot potential diseases, assess plant health and explore treatment options.</span>
            <span className="hidden md:inline">Eye Vision combines artificial intelligence and precision agriculture to help identify potential crop diseases, assess plant health, and support informed treatment decisions through image-based analysis.</span>
          </p>
          <ul className="mt-[clamp(2rem,5vh,4rem)] hidden max-w-[32rem] gap-5 md:grid lg:mr-12">
            {features.map(([Icon, title, description]) => (
              <li key={title} className="flex gap-3.5 max-lg:items-center">
                <Icon aria-hidden="true" className="size-10 shrink-0 rounded-xl bg-emerald-300/10 p-2.5 text-emerald-200" />
                <div>
                  <h3 className="text-[15px] font-semibold">{title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#c4ded1] max-lg:sr-only">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="auth-form flex items-center justify-center px-6 py-9 md:px-[4vw] md:py-12">
        {children}
      </section>
    </main>
  );
}
