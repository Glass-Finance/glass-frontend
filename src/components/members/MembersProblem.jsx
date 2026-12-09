/**
 * Member "Problem" section — one phone, three beats.
 *
 * ONE persistent phone whose screen changes. The story is told in this order,
 * and every message is sent at the moment the story needs it, never before:
 *
 *   BEAT 1 · Dues details get buried (chat)
 *     "Today" pill → Admin reminder → "Can someone resend the account number"
 *     → Admin's bank details (cut off by the compose bar, exactly the first
 *     Figma frame). Then the hunt: search field empty → "Account Details"
 *     → "No Result Found" + callout. Search closes, "Okay, thanks." is sent.
 *
 *   BEAT 2 · Leave the chat to pay (bank app)
 *     home → recipient (callout) → amount → review → success.
 *
 *   BEAT 3 · Proof of payment (chat → gallery → chat)
 *     Back in the chat: your ₦4,000 receipt, "Confirmed 👍", then Admin asks
 *     Tunde about his levy. The thread is scrolled hunting for his receipt,
 *     the gallery opens (callout), and only THEN Tunde's receipt and the
 *     admin's "I've seen your payment" arrive.
 *
 * Messages are exported one-by-one from Figma and pop in individually
 * (Web Animations API, so no Tailwind keyframe is required). Reorder or retime
 * everything in MSG and the SCENES below.
 *
 * Respects prefers-reduced-motion by showing the first screenful only.
 * Styling is Tailwind-only.
 */

import { useEffect, useRef } from "react";
import ProblemStoryBackdrop from "../ProblemStoryBackdrop";

import phoneFrame from "../../assets/problem/phone-frame.png";
import chatWallpaper from "../../assets/problem/chat-wallpaper.svg";
import chatHeader from "../../assets/problem/chat-header.svg";
import chatToday from "../../assets/problem/chat-today-pill.svg";
import composeBar from "../../assets/problem/bottom-bar.svg";
import iconSignal from "../../assets/problem/icon-signal.svg";
import searchBar from "../../assets/problem/search-bar.svg";
import bankHome from "../../assets/problem/bank-home.svg";
import bankRecipient from "../../assets/problem/bank-recipient.svg";
import bankAmount from "../../assets/problem/bank-amount.svg";
import bankReview from "../../assets/problem/bank-review.svg";
import bankSuccess from "../../assets/problem/bank-success.svg";
import galleryScreen from "../../assets/problem/member-gallery.svg";
import searchFieldEmpty from "../../assets/problem/search-field-empty.svg";
import searchFieldFilled from "../../assets/problem/search-field-filled.svg";

import msg1 from "../../assets/problem/member-msg-1.svg";
import msg2 from "../../assets/problem/member-msg-2.svg";
import msg3 from "../../assets/problem/member-msg-3.svg";
import msg4 from "../../assets/problem/member-msg-4.svg";
import msg5 from "../../assets/problem/member-msg-5.svg";
import msg6 from "../../assets/problem/member-msg-6.svg";
import msg7 from "../../assets/problem/member-msg-7.svg";
import msg8 from "../../assets/problem/member-msg-8.svg";
import msg9 from "../../assets/problem/member-msg-9.svg";

const HEADLINE = "Paying Dues Shouldn’t Be A Hassle";
const LEDE =
  "From searching group chats for payment details to switching apps and keeping receipts, a simple payment becomes unnecessarily complicated.";

/* ── Every chat message, named by what it SAYS ────────────────────────────
   w/h  – the export's size (px)
   ml   – left margin inside the 252px screen
   mt   – space above it (gap to the previous message)
   hold – pause (ms) after it lands, before the next beat
   Which scene sends which message is decided in SCENES, not here. */
const PILL = { src: chatToday, w: 102, h: 24, ml: 75, mt: 0 };

const MSG = {
  reminder: { src: msg1, w: 234, h: 188, ml: 6, mt: 8, hold: 1700 }, // Admin: dues reminder
  resend: { src: msg2, w: 192, h: 62, ml: 40, mt: 9, hold: 1500 }, // You: resend the account number
  details: { src: msg3, w: 234, h: 158, ml: 10, mt: 11, hold: 2200 }, // Admin: bank details (cut off)
  thanks: { src: msg4, w: 192, h: 47, ml: 38, mt: 9, hold: 1000 }, // You: "Okay, thanks."
  myReceipt: { src: msg5, w: 200, h: 209, ml: 38, mt: 11, hold: 1500 }, // You: ₦4,000 receipt
  confirmed: { src: msg6, w: 234, h: 53, ml: 10, mt: 11, hold: 1200 }, // Admin: "Confirmed 👍"
  askTunde: { src: msg7, w: 234, h: 83, ml: 8, mt: 9, hold: 1500 }, // Admin: "Tunde, have you paid your levy?"
  tundeReceipt: { src: msg8, w: 210, h: 249, ml: 14, mt: 9, hold: 1700 }, // Tunde: receipt, "paid last week"
  seen: { src: msg9, w: 208, h: 68, ml: 22, mt: 9, hold: 1800 }, // Admin: "I've seen your payment"
};

const BANK_STEPS = [
  { src: bankHome, alt: "Bank app home with recent transactions" },
  { src: bankRecipient, alt: "Choose recipient: bank, account number and account name" },
  { src: bankAmount, alt: "Enter amount and description" },
  { src: bankReview, alt: "Transfer details to review" },
  { src: bankSuccess, alt: "Transfer successful" },
];

const NOTES = {
  search: "Dues details get buried. Search finds nothing.",
  bank: "Leave the chat. Open your bank. Type it all again.",
  proof: "Paid last week. Where is the receipt?",
};

const PHONE =
  "relative h-[564px] w-[273px] flex-none drop-shadow-[0_28px_40px_#00000055] translate-y-6 opacity-0 transition-[opacity,transform] duration-700 [&.ready]:translate-y-0 [&.ready]:opacity-100";
const SCREEN =
  "absolute top-[12px] left-[10px] h-[541px] w-[252px] overflow-hidden rounded-[38px] bg-[#f9f9fb]";
const FRAME = "pointer-events-none absolute inset-0 z-30 block size-full select-none";
const ARTBOARD =
  "pointer-events-none absolute -top-[12px] -left-[10px] block h-[564px] w-[273px] max-w-none select-none";

const NOTE_WRAP =
  "absolute top-[120px] left-full flex items-center [clip-path:inset(0_100%_0_0)] transition-[clip-path] duration-700 [&.show]:[clip-path:inset(0)] max-[760px]:static max-[760px]:mt-3 max-[760px]:flex-col max-[760px]:items-center";
const NOTE_LINE =
  "w-[46px] flex-none border-t-2 border-dashed border-[#e0ab88] max-[760px]:h-7 max-[760px]:w-auto max-[760px]:border-t-0 max-[760px]:border-l-2";
const NOTE_CARD =
  "w-[210px] rounded-lg border-l-4 border-[#e0ab88] bg-white px-4 py-3 text-[15px] leading-[1.35] font-medium text-[#0f1d6e] shadow-[0_8px_24px_#0000001a]";

/** iOS status bar, matching the one baked into the bank-app exports. */
function StatusBar() {
  return (
    <div className="relative z-10 flex h-11 flex-none items-center justify-between px-[26px] pb-1 text-[14.5px] leading-none font-semibold text-black">
      <span>9:41</span>
      <span className="flex items-center gap-[5px]">
        <img src={iconSignal} alt="" draggable="false" className="block h-[11px] w-[17px]" />
        <svg width="15" height="11" viewBox="0 0 15 11" fill="none" aria-hidden="true">
          <path
            d="M7.5 2.2c1.9 0 3.6.8 4.9 2l.9-.9A9.3 9.3 0 0 0 7.5.9C5.2.9 3 1.8 1.3 3.3l.9.9a7 7 0 0 1 5.3-2Zm0 3.2c1.1 0 2.1.4 2.9 1.1l.9-.9a6.1 6.1 0 0 0-3.8-1.4c-1.4 0-2.8.5-3.8 1.4l.9.9c.8-.7 1.8-1.1 2.9-1.1Zm0 3.1c.4 0 .8.2 1.1.4L7.5 10 6.4 8.9c.3-.2.7-.4 1.1-.4Z"
            fill="#000"
          />
        </svg>
        <span className="relative grid h-[11px] w-[19px] place-items-center rounded-[3.5px] bg-black text-[7.5px] leading-none font-bold text-white after:absolute after:-right-[2px] after:h-[4px] after:w-[1.5px] after:rounded-r-full after:bg-black/45 after:content-['']">
          73
        </span>
      </span>
    </div>
  );
}

export default function MembersProblem() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const $ = (role) => root.querySelector(`[data-role="${role}"]`);
    const $$ = (role) => [...root.querySelectorAll(`[data-role="${role}"]`)];

    let R = 0;
    let observer;

    const flag = (role, on) => $(role)?.classList.toggle("on", on);
    const setStep = (k) => $$("bankStep").forEach((el, i) => el.classList.toggle("on", i === k));

    /** Add one message to the thread; it pops in on its own. */
    const pushMsg = ({ src, w, h, ml, mt }, animate = true) => {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.width = w;
      img.height = h;
      img.draggable = false;
      img.className = "block max-w-none flex-none";
      Object.assign(img.style, {
        width: `${w}px`,
        height: `${h}px`,
        marginLeft: `${ml}px`,
        marginTop: `${mt}px`,
        transformOrigin: ml > 30 ? "right bottom" : "left bottom",
      });
      $("thread").appendChild(img);
      if (animate && img.animate) {
        img.animate(
          [
            { opacity: 0, transform: "translateY(14px) scale(0.94)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 380, easing: "cubic-bezier(0.2,0.9,0.3,1.1)", fill: "backwards" },
        );
      }
    };

    const resetSearch = () => {
      flag("searchBar", false); // "No Result Found" off first, always
      flag("searchFilled", false);
      flag("searchField", false);
    };

    const scrollTo = (y, ms) => {
      const track = $("track");
      track.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.45,0,0.2,1)` : "none";
      track.style.transform = `translateY(${-y}px)`;
    };
    const maxScroll = () => Math.max(0, $("track").offsetHeight - $("view").clientHeight);
    /** A new message landed: push the chat up so it stays in view. */
    const follow = () => scrollTo(maxScroll() + 10, 450);

    /** Send a message, optionally pushing the chat up, then let it breathe. */
    const send = async (z, m, { scroll = true } = {}) => {
      pushMsg(m);
      if (scroll) follow();
      await z(m.hold);
    };

    const say = async (z, text) => {
      $("note").classList.remove("show");
      await z(450);
      $("noteText").textContent = text;
      $("note").classList.add("show");
    };
    const hush = async (z) => {
      $("note").classList.remove("show");
      await z(450);
    };

    const SCENES = [
      /* BEAT 1 · The first screenful, then a search that finds nothing. */
      async function buried(z) {
        flag("bankScreen", false);
        flag("galleryScreen", false);
        resetSearch();
        $("note").classList.remove("show");
        $("thread").innerHTML = ""; // start the conversation over each loop
        scrollTo(0, 0);
        await z(1000);

        pushMsg(PILL);
        await z(700);
        // Exactly the first Figma frame: these three stay put (no scrolling),
        // the third is cut off by the compose bar.
        await send(z, MSG.reminder, { scroll: false });
        await send(z, MSG.resend, { scroll: false });
        await send(z, MSG.details, { scroll: false });

        // The hunt for the details: empty field → "Account Details" → no result.
        flag("searchField", true);
        await z(1200);
        flag("searchFilled", true);
        await z(1400);
        flag("searchBar", true);
        await z(1100);
        await say(z, NOTES.search);
        await z(2800);

        // Give up on search, acknowledge, go pay.
        await hush(z);
        resetSearch();
        await z(600);
        await send(z, MSG.thanks); // this one pushes the chat up
        await z(500);
      },

      /* BEAT 2 · Leave the chat and pay in the bank app. */
      async function bank(z) {
        setStep(-1);
        flag("bankScreen", true);
        await z(350);
        for (let k = 0; k < BANK_STEPS.length; k++) {
          setStep(k);
          if (k === 1) await say(z, NOTES.bank);
          await z(1300);
        }
        await hush(z);
        await z(500);
      },

      /* BEAT 3 · Back in the chat; proof is needed; gallery; then it's sent. */
      async function proof(z) {
        flag("bankScreen", false); // chat is exactly where we left it
        await z(800);

        await send(z, MSG.myReceipt);
        await send(z, MSG.confirmed);
        await z(700); // some time passes
        await send(z, MSG.askTunde); // the question that needs proof

        // Hunting for the old receipt: all the way up, then partway back down.
        scrollTo(0, 2200);
        await z(2500);
        scrollTo(maxScroll() * 0.45, 1400);
        await z(1700);

        // Nothing here → the gallery.
        flag("galleryScreen", true);
        await z(1200);
        await say(z, NOTES.proof);
        await z(2800);
        await hush(z);
        flag("galleryScreen", false);
        await z(700);

        // Receipt found and sent; admin confirms.
        await send(z, MSG.tundeReceipt);
        await send(z, MSG.seen);
      },
    ];

    async function play(index) {
      const run = ++R;
      const wait = (ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        }).then(() => {
          if (run !== R) throw 0; // superseded — unwind quietly
        });

      try {
        $("phone").classList.add("ready");
        for (let i = index; i < SCENES.length; i++) {
          await SCENES[i](wait);
          if (i < SCENES.length - 1) await wait(400);
        }
        await wait(3500);
        play(0);
      } catch {
        /* stopped: component unmounted */
      }
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      pushMsg(PILL, false);
      [MSG.reminder, MSG.resend, MSG.details].forEach((m) => pushMsg(m, false));
      $("phone").classList.add("ready");
      return undefined;
    }

    let started = false;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries, o) => {
          if (entries[0].isIntersecting && !started) {
            started = true;
            play(0);
            o.disconnect();
          }
        },
        { threshold: 0.3 },
      );
      observer.observe($("player"));
    } else {
      play(0);
    }

    return () => {
      R++; // cancel anything in flight
      if (observer) observer.disconnect();
    };
  }, []);

  return (
    <section
      ref={rootRef}
      className="relative mx-auto max-w-[1240px] overflow-x-clip px-4 pt-[72px] pb-[88px] font-[Inter,sans-serif] text-[17px] leading-[1.55] max-[1000px]:pt-[56px] max-[1000px]:pb-16"
      id="problem"
    >
      <div className="relative text-center">
        <span className="inline-flex items-center rounded-full border border-brand-deep/25 px-5 py-2 text-[13px] font-medium tracking-[0.02em] text-brand-deep uppercase">
          The Problem
        </span>
        <h2 className="mt-[26px] text-[clamp(26px,5vw,58px)] font-bold leading-[1.15] tracking-[-0.02em] text-balance text-brand-ink">
          {HEADLINE}
        </h2>
        <p className="mx-auto mt-[18px] max-w-[80ch] text-[clamp(15px,2vw,17px)] leading-[1.7] text-black/60">
          {LEDE}
        </p>
      </div>

      <div data-role="player" className="relative mt-16 max-[1000px]:mt-11">
        <div className="relative isolate flex min-h-[660px] items-center justify-center overflow-hidden rounded-[8px] border border-black/10 py-12 max-[760px]:min-h-[760px]">
          <ProblemStoryBackdrop className="absolute inset-0" />

          <div className="relative z-10 flex flex-col items-center">
            <div
              data-role="phone"
              className={PHONE}
              role="img"
              aria-label="A group chat the member scrolls and searches for payment details, then a bank app they switch to in order to pay, then the chat again while looking for a receipt"
            >
              <div className={SCREEN}>
                {/* Layer 1 — the group chat. */}
                <div
                  data-role="chatScreen"
                  className="absolute inset-0 flex flex-col bg-[#efeae2] bg-cover bg-center font-[-apple-system,'SF_Pro_Text',Roboto,'Segoe_UI',system-ui,sans-serif]"
                  style={{ backgroundImage: `url(${chatWallpaper})` }}
                >
                  <div className="relative flex-none bg-[#f7f7f7]">
                    <StatusBar />
                    <div className="relative h-11">
                      <img
                        src={chatHeader}
                        alt=""
                        draggable="false"
                        className="block h-11 w-full"
                      />
                      <div
                        data-role="searchField"
                        className="absolute inset-0 flex items-center justify-center bg-[#f7f7f7] opacity-0 transition-opacity duration-300 [&.on]:opacity-100"
                      >
                        <div className="relative h-[29px] w-[189px]">
                          <img
                            src={searchFieldEmpty}
                            alt=""
                            draggable="false"
                            className="absolute inset-0 block h-full w-full max-w-none"
                          />
                          <img
                            data-role="searchFilled"
                            src={searchFieldFilled}
                            alt=""
                            draggable="false"
                            className="absolute inset-0 block h-full w-full max-w-none opacity-0 transition-opacity duration-300 [&.on]:opacity-100"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div data-role="view" className="relative min-h-0 flex-1 overflow-hidden">
                    <div data-role="track" className="flex flex-col pt-4 will-change-transform">
                      <div data-role="thread" className="flex flex-col items-start" />
                    </div>
                  </div>

                  <div className="relative z-10 h-[66px] flex-none bg-white">
                    <img
                      src={composeBar}
                      alt=""
                      draggable="false"
                      className="absolute inset-0 block h-full w-full"
                    />
                    <img
                      data-role="searchBar"
                      src={searchBar}
                      alt=""
                      draggable="false"
                      className="absolute inset-0 block h-full w-full opacity-0 transition-opacity duration-400 [&.on]:opacity-100"
                    />
                  </div>
                </div>

                {/* Layer 2 — the bank app, one screen at a time. */}
                <div
                  data-role="bankScreen"
                  className="pointer-events-none absolute inset-0 z-20 bg-[#f9f9fb] opacity-0 transition-opacity duration-500 [&.on]:opacity-100"
                >
                  {BANK_STEPS.map((step) => (
                    <img
                      key={step.src}
                      data-role="bankStep"
                      src={step.src}
                      alt={step.alt}
                      draggable="false"
                      className="absolute inset-0 block h-full w-full translate-y-2 opacity-0 transition-[opacity,transform] duration-500 [&.on]:translate-y-0 [&.on]:opacity-100"
                    />
                  ))}
                </div>

                {/* Layer 3 — photo gallery */}
                <div
                  data-role="galleryScreen"
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden bg-black opacity-0 transition-opacity duration-500 [&.on]:opacity-100"
                >
                  <img
                    src={galleryScreen}
                    alt="Screenshots saved in a gallery"
                    draggable="false"
                    className={ARTBOARD}
                  />
                </div>
              </div>

              <img src={phoneFrame} alt="" draggable="false" className={FRAME} />
            </div>

            <div data-role="note" className={NOTE_WRAP}>
              <i className={NOTE_LINE} />
              <span data-role="noteText" className={NOTE_CARD} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
