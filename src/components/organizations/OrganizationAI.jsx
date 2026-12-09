import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  MessageCircle,
  MoreHorizontal,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "../ui/Button";
import { goToApp } from "../../utils/deviceRedirect";

const MotionButton = motion.create(Button);

/**
 * Glass AI section.
 * The demo is real UI driven by a small state machine (no Lottie, no inline styles).
 * It auto-plays once when scrolled into view; any click hands control to the visitor.
 */

const FEATURES = [
  {
    title: "Analyse",
    description: "Understand payments, outstanding dues, and collection performance.",
    icon: BarChart3,
  },
  {
    title: "Take Action",
    description: "Create payment plans and manage member dues with a simple prompt.",
    icon: Zap,
  },
  {
    title: "Get Answers",
    description: "Find information about members and payments without navigating multiple pages.",
    icon: MessageCircle,
  },
];

const STAGE = {
  TEASER: 0,
  GREETING: 1,
  CHECKING: 2,
  SUMMARY: 3,
  TYPING_COMPARE: 4,
  ANALYSIS: 5,
  TYPING_LEVY: 6,
  PREPARING: 7,
  REVIEW: 8,
  CREATING: 9,
  CREATED: 10,
  NO_CONTEXT: 11,
  NEW_CONVERSATION: 12,
};

const QUESTION_PAID = "Who hasn't paid yet?";
const QUESTION_COMPARE = "How are collections compared to last month?";
const PROMPT_LEVY = "Create a ₦4,000 development levy for all members, due next Friday.";

const TYPE_SPEED = 38;
/** Type the text, hold so it can be read, glide to Send, click it (box clears), then move on. */
const SEND_BEAT = 2000;
const typeDuration = (text) => text.length * TYPE_SPEED + SEND_BEAT;

/** What gets typed into the text box at each typing stage. */
const TYPING_TARGETS = {
  [STAGE.TYPING_COMPARE]: QUESTION_COMPARE,
  [STAGE.TYPING_LEVY]: PROMPT_LEVY,
};

/** Stages that always advance on their own, even after the visitor has taken over. */
const FORCED_DELAY = {
  [STAGE.CHECKING]: 1100,
  [STAGE.PREPARING]: 1100,
  [STAGE.CREATING]: 1100,
  [STAGE.TYPING_COMPARE]: typeDuration(QUESTION_COMPARE),
  [STAGE.TYPING_LEVY]: typeDuration(PROMPT_LEVY),
};

/** Stages that advance only while the demo is auto-playing. */
const AUTO_DELAY = {
  [STAGE.GREETING]: 1500,
  // Typing views sit higher and wider so the typed text and the chat above it are both in frame.
  [STAGE.SUMMARY]: 3000,
  [STAGE.ANALYSIS]: 3600,
  [STAGE.REVIEW]: 3000,
  [STAGE.CREATED]: 3200,
  [STAGE.NO_CONTEXT]: 2400,
  [STAGE.NEW_CONVERSATION]: 2200,
};

/** The Friday of next week, so "due next Friday" never goes stale. */
function getNextFriday() {
  const today = new Date();
  const daysToNextMonday = (8 - today.getDay()) % 7 || 7;
  today.setDate(today.getDate() + daysToNextMonday + 4);
  const weekday = today.toLocaleDateString("en-GB", { weekday: "short" });
  const rest = today.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${weekday}, ${rest}`;
}

const DUE_DATE = getNextFriday();

/**
 * The chat is a fixed portrait panel (design size) that sits inside the purple glass square.
 * A "camera" zooms and pans over it so each moment shows the relevant detail.
 * s = zoom (1 = panel at design size), y = the panel-space y that sits at the centre of the view.
 */
const PANEL_W = 300;
const PANEL_H = 560;
const one = (s, y) => [{ s, y, at: 0 }];
/**
 * Camera moves per stage: a list of { s, y, at } shots (at = ms after the stage starts).
 * New messages open at the top of the chat, pan down to what was brought out, then ease back
 * to show the clicked thing in full. Top views keep a clear band of purple above the panel.
 */
const CAMERA = {
  [STAGE.GREETING]: one(1.2, 147),
  [STAGE.CHECKING]: one(1.3, 135),
  [STAGE.SUMMARY]: [
    { s: 1.3, y: 135, at: 0 },
    { s: 1.2, y: 260, at: 900 },
    { s: 1.05, y: 290, at: 2000 },
  ],
  // Typing views sit higher and wider so the typed text and the chat above it are both in frame.
  [STAGE.TYPING_COMPARE]: one(1.1, 370),
  [STAGE.ANALYSIS]: [
    { s: 1.3, y: 135, at: 0 },
    { s: 1.2, y: 270, at: 1200 },
    { s: 1.05, y: 300, at: 2400 },
  ],
  [STAGE.TYPING_LEVY]: one(1.1, 370),
  [STAGE.PREPARING]: one(1.3, 135),
  [STAGE.REVIEW]: [
    { s: 1.3, y: 135, at: 0 },
    { s: 1.15, y: 330, at: 1100 },
    { s: 1.0, y: 320, at: 2100 },
  ],
  [STAGE.CREATING]: one(1.0, 320),
  [STAGE.CREATED]: [
    { s: 1.3, y: 135, at: 0 },
    { s: 1.25, y: 260, at: 900 },
    { s: 1.05, y: 290, at: 2000 },
  ],
  [STAGE.NO_CONTEXT]: one(1.2, 147),
  [STAGE.NEW_CONVERSATION]: one(1.2, 147),
};

const BAR_TONES = {
  brand: "bg-[#0030A8]",
  muted: "bg-black/20",
  warm: "bg-[#9A6B00]",
};

function Bar({ value, tone = "brand" }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
      <motion.div
        className={`h-full rounded-full ${BAR_TONES[tone]}`}
        initial={reduceMotion ? false : { width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
    </div>
  );
}

function Rise({ children, className = "" }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[13px]">
      <span className="text-black/55">{label}</span>
      <span className="font-medium text-black">{children}</span>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="grid gap-2.5 rounded-g-2 border border-black/10 bg-white/70 p-4">
      {title && <h4 className="text-[15px] font-medium text-black">{title}</h4>}
      {children}
    </div>
  );
}

function CardButton({ primary = false, disabled = false, target = false, onClick, children }) {
  return (
    <Button
      type="button"
      data-cursor={target ? "" : undefined}
      disabled={disabled}
      onClick={onClick}
      variant={primary ? "primary" : "outline-neutral"}
      size="sm"
      className={`px-3 py-2.5 text-[13px] ${
        primary ? "" : "border-black/15 bg-white hover:bg-white/60"
      }`}
    >
      {children}
    </Button>
  );
}

function Chip({ onClick, target = false, children }) {
  return (
    <Button
      type="button"
      data-cursor={target ? "" : undefined}
      onClick={onClick}
      variant="tonal"
      size="sm"
      className="justify-start border-black/10 bg-white/70 px-3 py-2.5 text-left text-[13px] font-normal text-[#0030A8] hover:bg-white"
    >
      {children}
    </Button>
  );
}

function BotText({ children }) {
  return <p className="text-[14px] leading-relaxed text-black">{children}</p>;
}

function UserBubble({ children }) {
  return (
    <p className="max-w-[85%] self-end rounded-g-2 bg-black/[0.06] px-3.5 py-2.5 text-[14px] leading-snug text-black">
      {children}
    </p>
  );
}

function Loading({ children }) {
  return <p className="animate-pulse text-[13px] text-black/55">{children}</p>;
}

/**
 * Opening card. The arrow flies in, clicks the three-dot button, the "Ask Assistant" button
 * pops up in its place, the arrow clicks that, and the demo moves on to the chat.
 * `onAuto` advances the autoplay; `onAsk` is a visitor's own click (it hands them control).
 */
function PlanTeaser({ onAsk, onAuto }) {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef(null);
  const dotsRef = useRef(null);
  const askRef = useRef(null);
  const manual = useRef(false);
  const autoRef = useRef(onAuto);
  const [isManual, setIsManual] = useState(false);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(null);

  useEffect(() => {
    autoRef.current = onAuto;
  }, [onAuto]);

  const tipOf = (el) => {
    const r = rootRef.current.getBoundingClientRect();
    const t = el.getBoundingClientRect();
    return { x: t.left - r.left + t.width * 0.62, y: t.top - r.top + t.height * 0.55 };
  };

  // 1. arrow flies in to the three dots, clicks, and the menu opens.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !dotsRef.current) return undefined;
    const r = root.getBoundingClientRect();
    const k = r.width / 599;
    setCursor({
      size: 31 * k,
      from: { x: 557.5 * k, y: (r.height / 480) * 427.5 },
      ...tipOf(dotsRef.current),
      delay: 0.2,
      duration: 1.2,
    });
    const timer = setTimeout(() => {
      if (!manual.current) setOpen(true);
    }, 1700);
    return () => clearTimeout(timer);
  }, []);

  // 2. once the menu is open, the arrow moves to "Ask Assistant", clicks, and we advance.
  useEffect(() => {
    if (!open || manual.current) return undefined;
    const move = setTimeout(() => {
      if (askRef.current) {
        setCursor((c) => c && { ...c, ...tipOf(askRef.current), delay: 0, duration: 0.6 });
      }
    }, 450);
    const next = setTimeout(
      () => {
        if (!manual.current) autoRef.current();
      },
      450 + 600 + 150 + 700,
    );
    return () => {
      clearTimeout(move);
      clearTimeout(next);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative grid h-full place-items-center p-5 sm:p-8">
      <div className="grid w-full max-w-[360px] gap-3.5 rounded-g-2 border border-black/10 bg-white/90 p-5 text-[13px] text-black shadow-sm">
        <div className="flex min-h-8 items-center justify-between">
          <span className="rounded bg-success-tint px-2 py-0.5 text-xs font-medium text-success">
            ● Active
          </span>
          {open ? (
            <MotionButton
              ref={askRef}
              type="button"
              onClick={() => {
                manual.current = true;
                setIsManual(true);
                onAsk();
              }}
              fullWidth={false}
              variant="tonal"
              size="xs"
              className="rounded-g-1 bg-white px-3 py-1.5 text-[13px] shadow-md transition hover:shadow-lg"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{ transformOrigin: "100% 0" }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <Sparkles className="h-4 w-4 text-[#8B5FD6]" aria-hidden="true" />
              Ask Assistant
            </MotionButton>
          ) : (
            <Button
              ref={dotsRef}
              type="button"
              aria-label="More actions"
              onClick={() => {
                manual.current = true;
                setIsManual(true);
                setCursor(null);
                setOpen(true);
              }}
              fullWidth={false}
              variant="outline-neutral"
              size="icon-sm"
              className="rounded-full border-black/15 bg-white text-black/70 hover:bg-black/[0.03]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="font-medium">Association Dues</span>
          <span className="rounded-full bg-[#FFF6B8] px-2.5 py-0.5 text-xs">Monthly</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-base">₦5,000</span>
          <span className="text-black/60">
            <b className="font-medium text-black">₦1.2M</b>/₦2M collected
          </span>
        </div>
        <Bar value={60} tone="warm" />
        <div className="flex items-center justify-between text-xs text-black/55">
          <span>
            <b className="font-medium text-black">24</b> / 120 members paid
          </span>
          <span>Due Apr 1</span>
        </div>
      </div>
      {cursor && !isManual && (
        <Cursor
          x={cursor.x}
          y={cursor.y}
          size={cursor.size}
          from={reduceMotion ? undefined : cursor.from}
          delay={cursor.delay}
          duration={cursor.duration}
        />
      )}
    </div>
  );
}

function useTypewriter(text, key = text) {
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useState({ key: "", count: 0 });

  useEffect(() => {
    if (!text || reduceMotion) return undefined;

    const timer = setInterval(
      () =>
        setProgress((current) => {
          const count = current.key === key ? current.count : 0;
          return { key, count: Math.min(count + 1, text.length) };
        }),
      TYPE_SPEED,
    );
    return () => clearInterval(timer);
  }, [text, key, reduceMotion]);

  const count = !text ? 0 : reduceMotion ? text.length : progress.key === key ? progress.count : 0;
  return { text: text.slice(0, count), done: text.length > 0 && count >= text.length };
}

const CURSOR_PATH =
  "M30.6218 14.5236C30.6579 13.7854 30.2617 13.1011 29.5774 12.795L2.56639 0.17211C2.23182 0.013364 1.85612 -0.0372544 1.49147 0.0272843C1.12682 0.0918231 0.791316 0.268315 0.53156 0.532249C-0.00866031 1.07246 -0.152719 1.88277 0.171413 2.56703L12.7766 29.5775C13.0827 30.2077 13.7129 30.6219 14.4152 30.6219H14.5233C15.2616 30.5858 15.8918 30.0997 16.1259 29.3974L18.809 21.3483L28.461 31L31 28.461L21.3481 18.8093L29.3973 16.1263C30.0996 15.8922 30.5858 15.2619 30.6218 14.5236Z";

/**
 * Big black arrow that glides to (x, y), then "clicks": the arrow dips and a purple ring expands.
 * (x, y) is the arrow tip; size is the icon size in px. `from` sets where it starts.
 */
function Cursor({ x, y, size = 26, from, duration = 0.6, delay = 0 }) {
  const reduceMotion = useReducedMotion();
  const [clicks, setClicks] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setClicks((n) => n + 1), (delay + duration) * 1000 + 150);
    return () => clearTimeout(timer);
  }, [x, y, delay, duration]);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-20"
      initial={from ? { x: from.x, y: from.y } : false}
      animate={{ x, y }}
      transition={reduceMotion ? { duration: 0 } : { duration, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {clicks > 0 && !reduceMotion && (
        <motion.span
          key={`ring-${clicks}`}
          className="absolute rounded-full border-2 border-[#6B40CF]"
          style={{
            width: size * 1.35,
            height: size * 1.35,
            left: -size * 0.675,
            top: -size * 0.675,
          }}
          initial={{ scale: 0.67, opacity: 1 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      )}
      <motion.svg
        key={`arrow-${clicks}`}
        viewBox="0 0 31 31"
        width={size}
        height={size}
        className="drop-shadow-md"
        style={{ transformOrigin: "0 0" }}
        initial={{ scale: 1 }}
        animate={{ scale: reduceMotion ? 1 : [1, 0.82, 1] }}
        transition={{ duration: 0.3 }}
      >
        <path d={CURSOR_PATH} fill="#000" stroke="#fff" strokeWidth="1" />
      </motion.svg>
    </motion.div>
  );
}

function Chat({ stage, go, auto, lap = 0, panAt = 0 }) {
  const reduceMotion = useReducedMotion();
  const scrollerRef = useRef(null);
  const rootRef = useRef(null);
  const [cursor, setCursor] = useState(null);
  const late = stage >= STAGE.PREPARING && stage <= STAGE.CREATED;
  const hasContext = stage >= STAGE.GREETING && stage <= STAGE.CREATED;
  const { text: typed, done } = useTypewriter(TYPING_TARGETS[stage] ?? "", `${stage}:${lap}`);
  const [sentFor, setSentFor] = useState(null);
  const sentKey = `${stage}:${lap}`;
  const sent = sentFor === sentKey;

  // Once typed, the demo "clicks" Send and the box clears before the next screen.
  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => setSentFor(sentKey), 1400);
    return () => clearTimeout(timer);
  }, [done, sentKey]);
  const contextLabel = hasContext ? (late ? "Ikeja Traders Club" : "Monthly dues") : null;

  // New content opens at the top; when the camera pans down, the chat scrolls down with it.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const behavior = reduceMotion ? "auto" : "smooth";
    if (panAt) {
      el.scrollTo({ top: 0, behavior: "auto" });
      const timer = setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior }), panAt);
      return () => clearTimeout(timer);
    }
    el.scrollTo({ top: el.scrollHeight, behavior });
    return undefined;
  }, [stage, panAt, reduceMotion]);

  // The cursor glides to whatever the demo is about to click or type into.
  useEffect(() => {
    if (!auto) return undefined;
    const timer = setTimeout(
      () => {
        const root = rootRef.current;
        const target = root?.querySelector("[data-cursor]");
        if (!root || !target) return;
        const r = root.getBoundingClientRect();
        const t = target.getBoundingClientRect();
        const k = r.width / root.offsetWidth || 1;
        setCursor({
          x: (t.left - r.left + t.width * 0.72) / k,
          y: (t.top - r.top + t.height * 0.55) / k,
        });
      },
      (done ? 500 : 350) + panAt,
    );
    return () => clearTimeout(timer);
  }, [stage, auto, done, panAt]);

  return (
    <div
      ref={rootRef}
      className="relative flex h-full flex-col overflow-hidden rounded-sm bg-[#F8F8FA] text-black shadow-2xl shadow-black/10"
    >
      <header className="flex items-center gap-2 border-b border-black/10 px-5 pb-3 pt-4 text-sm font-medium">
        <Sparkles className="h-4 w-4 text-[#8B5FD6]" aria-hidden="true" />
        AI Assistant
      </header>

      <div
        ref={scrollerRef}
        aria-live="polite"
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 pb-3 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {stage === STAGE.NEW_CONVERSATION && (
          <Rise className="grid gap-2">
            <BotText>How can I help Ikeja Traders Club today?</BotText>
            <Chip target onClick={() => go(STAGE.CHECKING)}>
              Who hasn't paid their monthly dues?
            </Chip>
          </Rise>
        )}

        {stage === STAGE.NO_CONTEXT && (
          <Rise className="grid gap-2">
            <BotText>What would you like to know or do?</BotText>
            <Chip target onClick={() => go(STAGE.GREETING)}>
              Work with Monthly dues
            </Chip>
          </Rise>
        )}

        {stage === STAGE.GREETING && (
          <Rise className="grid gap-2">
            <BotText>What would you like to know or do with this payment plan?</BotText>
            <Chip target onClick={() => go(STAGE.CHECKING)}>
              {QUESTION_PAID}
            </Chip>
            <Chip onClick={() => go(STAGE.ANALYSIS)}>Analyse collection progress.</Chip>
            <Chip onClick={() => go(STAGE.ANALYSIS)}>Compare with last month.</Chip>
          </Rise>
        )}

        {stage >= STAGE.CHECKING && stage <= STAGE.TYPING_COMPARE && (
          <Rise className="flex flex-col gap-3">
            <UserBubble>{QUESTION_PAID}</UserBubble>
            {stage === STAGE.CHECKING && <Loading>Checking payment records…</Loading>}
          </Rise>
        )}

        {(stage === STAGE.SUMMARY || stage === STAGE.TYPING_COMPARE) && (
          <Rise className="grid gap-3">
            <BotText>
              12 of your 50 members have outstanding monthly dues, totalling ₦60,000.
            </BotText>
            <Card title="Monthly dues">
              <Row label="Members paid">38</Row>
              <Row label="Outstanding members">12</Row>
              <Row label="Outstanding amount">₦60,000</Row>
              <hr className="border-black/10" />
              <Row label="Collection progress">
                <span className="text-[#0030A8]">76%</span>
              </Row>
              <Bar value={76} />
              <CardButton>View outstanding members</CardButton>
            </Card>
            <Chip
              target={stage === STAGE.SUMMARY && lap === 0}
              onClick={() => go(STAGE.TYPING_COMPARE)}
            >
              {QUESTION_COMPARE}
            </Chip>
          </Rise>
        )}

        {(stage === STAGE.ANALYSIS || stage === STAGE.TYPING_LEVY) && (
          <Rise className="grid gap-3">
            <UserBubble>{QUESTION_COMPARE}</UserBubble>
            <BotText>
              Your collection rate is 76% this month, compared to 90% last month — a decrease of 14
              percentage points.
            </BotText>
            <Card title="Collection rate">
              <Row label="Last month">90%</Row>
              <Bar value={90} tone="muted" />
              <Row label="This month">76%</Row>
              <Bar value={76} />
              <hr className="border-black/10" />
              <p className="text-[13px] text-black/55">
                <span className="font-bold text-red-600">↓ 14 pts</span> from last month
              </p>
            </Card>
            <Chip target={stage === STAGE.ANALYSIS} onClick={() => go(STAGE.TYPING_LEVY)}>
              Create a development levy for all members
            </Chip>
          </Rise>
        )}

        {late && (
          <Rise className="flex flex-col gap-3">
            <div className="grid gap-0.5 text-xs">
              <span className="text-[#0030A8]">Monthly dues</span>
              <span className="text-black/55">12 outstanding · 76% collection.</span>
            </div>
            <UserBubble>{PROMPT_LEVY}</UserBubble>
          </Rise>
        )}

        {stage === STAGE.PREPARING && <Loading>Preparing your payment plan…</Loading>}

        {(stage === STAGE.REVIEW || stage === STAGE.CREATING) && (
          <Rise className="grid gap-3">
            <BotText>
              I have prepared a new payment plan. Please review the details before creating it.
            </BotText>
            <Card title="Development levy">
              <Row label="Amount per member">₦4,000</Row>
              <Row label="Assigned members">All 50 members</Row>
              <Row label="Frequency">One-time</Row>
              <Row label="Due date">{DUE_DATE}</Row>
              <Row label="Expected collection">₦200,000</Row>
              <p className="text-xs text-black/55">A new plan. Monthly dues stays unchanged.</p>
              {stage === STAGE.CREATING ? (
                <Loading>Creating payment plan…</Loading>
              ) : (
                <>
                  <CardButton primary target onClick={() => go(STAGE.CREATING)}>
                    Confirm &amp; Create
                  </CardButton>
                  <CardButton>Edit details</CardButton>
                </>
              )}
            </Card>
          </Rise>
        )}

        {stage === STAGE.CREATED && (
          <Rise className="grid gap-3">
            <BotText>
              Your development levy has been created successfully and assigned to all 50 members.
            </BotText>
            <Card>
              <div className="flex items-center justify-between">
                <h4 className="text-[15px] font-medium">Development levy</h4>
                <span className="rounded bg-success-tint px-2 py-0.5 text-xs font-medium text-success">
                  ● Active
                </span>
              </div>
              <p className="text-lg">₦4,000 per member</p>
              <Row label="Assigned members">50</Row>
              <Row label="Expected collection">₦200,000</Row>
              <CardButton target>View payment plan</CardButton>
            </Card>
          </Rise>
        )}
      </div>

      <div className="grid gap-2 px-4 pb-4">
        {contextLabel && (
          <div className="flex w-fit items-center gap-3 rounded-g-1 bg-[#CDDAFC] px-3 py-2 text-xs text-[#0030A8]">
            {contextLabel}
            <Button
              type="button"
              aria-label="Remove context"
              onClick={() => go(STAGE.NO_CONTEXT)}
              fullWidth={false}
              variant="tertiary"
              size="icon-sm"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        )}
        <div className="grid gap-3 rounded-g-2 border border-black/15 bg-white p-3">
          <span
            data-cursor={
              (stage === STAGE.TYPING_COMPARE || stage === STAGE.TYPING_LEVY) && !done
                ? ""
                : undefined
            }
            className="min-h-[2.75rem] text-[13px] leading-snug"
          >
            {typed && !sent ? (
              <span className="text-black">
                {typed}
                <span className="animate-pulse">|</span>
              </span>
            ) : (
              <span className="text-black/45">Ask a question or request an action…</span>
            )}
          </span>
          <span
            data-cursor={done ? "" : undefined}
            className="ml-auto rounded-g-1 bg-[#0030A8] px-4 py-1.5 text-[13px] text-white"
          >
            Send
          </span>
        </div>
      </div>
      {auto && cursor && <Cursor x={cursor.x} y={cursor.y} size={26} />}
    </div>
  );
}

function AIDemo() {
  const reduceMotion = useReducedMotion();
  const frameRef = useRef(null);
  const [stage, setStage] = useState(STAGE.TEASER);
  const [auto, setAuto] = useState(true);
  // lap 1 = the closing run: after the new conversation, "Who hasn't paid" is asked once more, then we loop.
  const [lap, setLap] = useState(0);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");
  const [size, setSize] = useState({ w: 600, h: 480 });
  const [shot, setShot] = useState(null);

  // Step through the stage's camera shots.
  useEffect(() => {
    const timers = (CAMERA[stage] ?? []).map((c, idx) =>
      idx === 0 ? null : setTimeout(() => setShot({ stage, lap, idx }), c.at),
    );
    return () => timers.forEach((t) => t && clearTimeout(t));
  }, [stage, lap]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !("ResizeObserver" in window)) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ w: width, h: height });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        setInView(visible);
        if (!visible) {
          setStage(STAGE.TEASER);
          setAuto(true);
          setLap(0);
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || stage === STAGE.TEASER) return undefined;
    const forced = FORCED_DELAY[stage];
    const finishing = stage === STAGE.SUMMARY && lap === 1;
    const restarts = finishing || (stage === STAGE.NEW_CONVERSATION && !auto);
    if (forced === undefined && (reduceMotion || (!auto && !restarts))) return undefined;

    const timer = setTimeout(() => {
      if (restarts) {
        setAuto(true);
        setLap(0);
        setStage(STAGE.TEASER);
      } else if (stage === STAGE.NEW_CONVERSATION) {
        // the demo clicks "Who hasn't paid their monthly dues?" and plays that answer once more
        setLap(1);
        setStage(STAGE.CHECKING);
      } else {
        setStage((current) => current + 1);
      }
    }, forced ?? AUTO_DELAY[stage]);
    return () => clearTimeout(timer);
  }, [stage, auto, lap, inView, reduceMotion]);

  const go = (next) => {
    setAuto(false);
    setLap(0);
    setStage(next);
  };

  const shots = CAMERA[stage] ?? CAMERA[STAGE.GREETING];
  const shotIdx = Math.min(
    shot?.stage === stage && shot?.lap === lap ? shot.idx : 0,
    shots.length - 1,
  );
  const cam = shots[shotIdx];
  const panAt = shots[1]?.at ?? 0;
  const k = Math.min(size.w / 560, size.h / 480);
  const scale = cam.s * k;
  const camera = {
    x: size.w / 2 - (PANEL_W / 2) * scale,
    y: size.h / 2 - cam.y * scale,
    scale,
  };

  return (
    <div className="overflow-hidden rounded-g-3 border border-brand-200 bg-[url('/ai/glass-ai-background.svg')] bg-cover bg-center shadow-xl shadow-brand-deep/10">
      <div
        ref={frameRef}
        className="relative aspect-[599/480] min-h-[420px] w-full overflow-hidden"
      >
        {stage === STAGE.TEASER ? (
          <PlanTeaser onAsk={() => go(STAGE.GREETING)} onAuto={() => setStage(STAGE.GREETING)} />
        ) : (
          <motion.div
            className="absolute left-0 top-0"
            style={{ width: PANEL_W, height: PANEL_H, transformOrigin: "0 0" }}
            initial={{ ...camera, opacity: 0 }}
            animate={{ ...camera, opacity: 1 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 1, ease: [0.4, 0, 0.2, 1], opacity: { duration: 0.4 } }
            }
          >
            <Chat stage={stage} go={go} auto={auto} lap={lap} panAt={panAt} />
          </motion.div>
        )}
      </div>
    </div>
  );
}

export default function OrganizationAI() {
  const navigate = useNavigate();

  return (
    <section id="glass-ai" className="py-[clamp(64px,8vw,104px)]">
      <div className="mx-auto max-w-[1140px] px-6">
        <header className="mx-auto mb-10 max-w-[920px] text-center md:mb-14">
          <div className="mb-5 flex justify-center">
            <span className="inline-flex items-center rounded-full border border-brand-deep/25 px-5 py-2 text-[13px] font-medium text-brand-deep">
              Introducing Glass AI
            </span>
          </div>
          <h2 className="text-[clamp(30px,5.5vw,62px)] font-bold leading-[1.12] tracking-[-0.02em] text-brand-ink">
            Less doing. More getting things done.
          </h2>
          <p className="mx-auto mt-4 max-w-[720px] text-[clamp(15px,2vw,17px)] leading-[1.7] text-black/60">
            From analysing payments to carrying out administrative tasks, simply tell Glass what you
            need and let it do the work.
          </p>
        </header>

        <div className="mx-auto grid max-w-[1040px] items-center gap-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-14">
          <ul className="space-y-6 md:space-y-8">
            {FEATURES.map(({ title, description, icon: Icon }) => (
              <li key={title} className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-brand-200 bg-white text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="pt-1">
                  <h3 className="text-[18px] font-semibold leading-snug text-brand-deep">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-[15px] leading-[1.6] text-black/60">{description}</p>
                </div>
              </li>
            ))}
          </ul>

          <AIDemo />
        </div>

        <div className="mt-10 flex justify-center md:mt-12">
          <Button
            onClick={() => goToApp("/sign-up", navigate)}
            fullWidth={false}
            variant="primary"
            size="md"
          >
            Join Glass
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
