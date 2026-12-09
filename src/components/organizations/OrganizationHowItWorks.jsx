import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { goToApp } from "../../utils/deviceRedirect";
import useScrollSteps from "../../hooks/useScrollSteps";

// ── How it works (organizations) ─────────────────────────────────────────────────
// ONE purple card that walks through the steps. Each step is a "scene"
// (circled icon + title + framed screenshot); all scenes are stacked in the
// same card and only the active one is visible, so switching steps swaps the
// content, not the card. Styling is the shared .hiw-* block in index.css.
//
// SCROLL-DRIVEN, not timed: the card is pinned in the viewport (sticky) and
// the step follows how far you have scrolled through the tall .hiw-track
// wrapper — one scroll zone per step. After the last step the card unpins and
// the page carries on to the next section. See useScrollSteps and the
// .hiw-track / .hiw-pin rules in index.css. There is no autoplay, hover-pause
// or swipe any more.
//
// Geometry is in the card's own coordinate space (1216x587):
//   ix        – left offset of the info block (icon + title), % of card width
//   ar        – aspect ratio of the screenshot box, used once on mobile
//   dir       – which way the screenshot slides in (+1 right, -1 left)
//   framePos  – the bordered frame, % of the card
//   screenPos – the screenshot inside its frame, % of the frame
const STEPS = [
  {
    ix: "1.97%",
    ar: "596/480",
    dir: "1",
    lines: ["Create your Community and", "get started!"],
    icon: "/hiw/icon-1.svg",
    screen: "/hiw/step-1.webp",
    screenAlt: "Glass asking whether to create a new community or join an existing one",
    framePos: { left: "49.095%", top: "4.940%", width: "57.566%", height: "89.949%" },
    screenPos: { left: "3.286%", top: "4.545%", width: "85.143%", height: "90.909%" },
  },
  {
    ix: "66.4%",
    ar: "622/480",
    dir: "-1",
    lines: ["Add Your Members"],
    icon: "/hiw/icon-2.svg",
    screen: "/hiw/step-2.webp",
    screenAlt: "The Add Members screen with a CSV upload table of community members",
    framePos: { left: "3.536%", top: "7.155%", width: "55.099%", height: "89.949%" },
    screenPos: { left: "3.582%", top: "4.545%", width: "92.836%", height: "90.909%" },
  },
  {
    ix: "1.97%",
    ar: "497/480",
    dir: "1",
    lines: ["Create Your Payment Plan"],
    icon: "/hiw/icon-3.svg",
    screen: "/hiw/step-3.webp",
    screenAlt:
      "The Create Payment Plan form with plan name, description, amount per member and frequency fields",
    framePos: { left: "52.385%", top: "5.111%", width: "44.819%", height: "89.779%" },
    screenPos: { left: "4.404%", top: "4.554%", width: "91.193%", height: "91.082%" },
  },
  {
    ix: "64.06%",
    ar: "640/480",
    dir: "-1",
    lines: ["Launch Your", "Community"],
    icon: "/hiw/icon-4.svg",
    screen: "/hiw/step-4.webp",
    screenAlt: "A confirmation screen reading Your Community Is Now Live",
    framePos: { left: "1.398%", top: "4.940%", width: "56.579%", height: "89.779%" },
    screenPos: { left: "3.488%", top: "4.554%", width: "93.023%", height: "91.082%" },
  },
];

const COUNT = STEPS.length;

export default function OrganizationHowItWorks() {
  const navigate = useNavigate();
  const { trackRef, active, started } = useScrollSteps(COUNT);
  const onCtaClick = () => goToApp("/sign-up", navigate);

  return (
    <section
      className="mx-auto w-full max-w-[1216px] px-5 py-[clamp(48px,8vw,104px)]"
      id="how-it-works"
    >
      <div className="text-center mb-12">
        <div className="mb-5 flex justify-center">
          <span className="inline-flex items-center border border-brand-deep/25 text-brand-deep text-[13px] font-medium px-5 py-2 rounded-full">
            How We Work
          </span>
        </div>

        <h2 className="text-[clamp(26px,5vw,58px)] font-bold text-brand-ink leading-[1.15] tracking-[-0.02em] mb-4">
          From setup to collecting dues.
          <br className="hidden md:block" /> All in one place.
        </h2>

        <p
          className="text-[clamp(15px,2vw,17px)] text-black/60 mx-auto leading-[1.7]"
          style={{ maxWidth: "720px" }}
        >
          Set up your community, link member payment methods, and let Glass handle the rest.
        </p>
      </div>

      {/* Tall track → sticky pin → card. The pin holds the card
          in place while the steps change on scroll. */}
      <div ref={trackRef} className="hiw-track" style={{ "--hiw-steps": COUNT }}>
        <div className="hiw-pin">
          <div className="hiw-slot">
            <div
              className={`hiw-card${started ? " is-in" : ""}`}
              role="group"
              aria-roledescription="carousel"
              aria-label={`How it works, step ${active + 1} of ${COUNT}`}
            >
              {STEPS.map((step, i) => (
                <article
                  key={step.screen}
                  className={`hiw-scene${started && i === active ? " is-active" : ""}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${COUNT}`}
                  aria-hidden={i !== active}
                  style={{
                    "--ix": step.ix,
                    "--ar": step.ar,
                    "--dir": step.dir,
                  }}
                >
                  <div className="hiw-info">
                    <div className="hiw-ico">
                      <img src={step.icon} alt="" width="72" height="72" aria-hidden="true" />
                    </div>
                    <h3>
                      {step.lines.map((line) => (
                        <span key={line} className="hiw-ln">
                          <span>{line}</span>
                        </span>
                      ))}
                    </h3>
                  </div>
                  <div className="hiw-frame" style={step.framePos}>
                    <div className="hiw-screen" style={step.screenPos}>
                      <img src={step.screen} alt={step.screenAlt} decoding="async" />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-16 flex justify-center max-[760px]:mt-20">
        <motion.button
          onClick={onCtaClick}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.97 }}
          className="relative inline-flex flex-nowrap items-center gap-3 whitespace-nowrap rounded-sm bg-[#002fa7] px-8 py-4 text-[14px] font-bold text-white shadow-2xl shadow-[#002fa7]/25"
        >
          <motion.span
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full"
            whileHover={{ translateX: "250%" }}
            transition={{ duration: 0.5 }}
          />
          <span className="relative z-10 shrink-0 whitespace-nowrap">Join Glass</span>
          <motion.svg
            className="relative z-10 shrink-0"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={{ x: [0, 4, 0] }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <path d="M5 12h14M12 5l7 7-7 7" />
          </motion.svg>
        </motion.button>
      </div>
    </section>
  );
}
