import { useState, useEffect } from "react";
import { useInvites } from "../../hooks/useInvites";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import PulseImg from "../common/PulseImg";

const SESSION_KEY = "glass_popup_dismissed_invites";

function getDismissedIds() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

function addDismissedIds(ids) {
  const existing = getDismissedIds();
  for (const id of ids) existing.add(id);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify([...existing]));
}

function CommunityAvatar({ name, logo }) {
  const initials = (name ?? "?").trim().slice(0, 2).toUpperCase();
  return (
    <div
      className={`w-[72px] h-[72px] rounded-sm text-white flex items-center justify-center text-2xl font-bold overflow-hidden mx-auto mt-0 mb-5 ${logo?.url ? "bg-transparent" : "bg-brand-deep"}`}
    >
      {logo?.url ? <PulseImg src={logo.url} className="w-full h-full" /> : initials}
    </div>
  );
}

export default function InvitePopup() {
  const { invites, isLoading, accept, reject, isAccepting, isRejecting } = useInvites();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  const pendingInvites = (invites ?? []).filter(
    (i) => (i.status ?? "").toUpperCase() === "PENDING",
  );
  const unseenInvites = pendingInvites.filter((i) => !getDismissedIds().has(String(i.id)));

  useEffect(() => {
    // `visible` isn't purely derived -- it can also be set false by a
    // dismiss/accept action below and must stay false after that even if
    // unseenInvites briefly stays non-empty, so this can't collapse into a
    // render-time expression.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!isLoading && unseenInvites.length > 0) setVisible(true);
  }, [isLoading, unseenInvites.length]);

  if (!visible || unseenInvites.length === 0) return null;

  const invite = unseenInvites[0];
  const remaining = unseenInvites.length;
  const isBusy = isAccepting || isRejecting;

  function handleLater() {
    addDismissedIds(unseenInvites.map((i) => String(i.id)));
    setVisible(false);
  }

  async function handleAccept() {
    await accept(invite.id);
    if (unseenInvites.length <= 1) setVisible(false);
    navigate("/member/home");
  }

  async function handleDecline() {
    await reject(invite.id);
    if (unseenInvites.length <= 1) setVisible(false);
  }

  return (
    /* Full-screen backdrop */
    <div className="fixed inset-0 bg-black/20 z-[200] flex items-center justify-center py-0 px-6">
      {/* Modal card */}
      <div className="w-full max-w-[360px] bg-surface-bg rounded-sm pt-9 px-6 pb-7 text-center">
        {/* Community avatar */}
        <CommunityAvatar name={invite.community?.name} logo={invite.community?.logo} />

        {/* Heading */}
        <p className="text-lg font-bold text-ink mt-0 mx-0 mb-2 leading-[1.3]">
          You've Been Invited To Join
        </p>

        {/* Community name */}
        <p className="text-base font-bold text-brand-deep mt-0 mx-0 mb-2">
          {invite.community?.name ?? "a Community"}
        </p>

        {/* Subtitle */}
        <p className="text-[13px] text-ink-ghost mt-0 mx-0 mb-8 leading-[1.5]">
          Accept the invite to start tracking your dues and payments.
        </p>

        {/* Accept button */}
        <Button
          onClick={handleAccept}
          disabled={isRejecting}
          loading={isAccepting}
          className="mb-3.5"
        >
          {isAccepting ? "Accepting…" : "Accept Invite"}
        </Button>

        {/* Decline link */}
        <Button variant="tertiary" size="sm" onClick={handleDecline} disabled={isBusy}>
          Decline Invite
        </Button>

        {/* Multiple invites — view all */}
        {remaining > 1 && (
          <button
            onClick={() => {
              handleLater();
              navigate("/member/notifications");
            }}
            className="block w-full bg-transparent border-none text-ink-ghost text-xs cursor-pointer pt-1"
          >
            +{remaining - 1} more invite{remaining - 1 > 1 ? "s" : ""} · View all
          </button>
        )}
      </div>
    </div>
  );
}
