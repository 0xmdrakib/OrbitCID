"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { BrandMark } from "./brand-mark";
import { Icon } from "./icons";

function Avatar({
  image,
  name,
}: {
  image?: string | null;
  name?: string | null;
}) {
  if (image)
    return (
      <img className="avatar" src={image} alt="" referrerPolicy="no-referrer" />
    );
  return (
    <span className="avatar avatar-fallback" aria-hidden="true">
      {(name || "U").slice(0, 1).toUpperCase()}
    </span>
  );
}

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signIn() {
    setBusy(true);
    setFailed(false);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/console",
      });
      if (result.error) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button className="ink-button" disabled={busy} onClick={signIn}>
      {busy
        ? "Connecting…"
        : failed
          ? "Sign-in failed. Retry"
          : "Continue with Google"}
      <Icon name="arrow" size={17} />
    </button>
  );
}

export function SiteHeader() {
  const inConsole = usePathname() === "/console";
  const { data: session, isPending } = authClient.useSession();
  const [accountMenu, setAccountMenu] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const accountPanelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!accountMenu) return;
    const firstItem =
      accountPanelRef.current?.querySelector<HTMLElement>("[role='menuitem']");
    firstItem?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setAccountMenu(false);
      accountButtonRef.current?.focus();
    };
    const outside = (event: PointerEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node))
        setAccountMenu(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
    };
  }, [accountMenu]);
  const signOut = () => {
    setAccountMenu(false);
    void authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.href = "/";
        },
      },
    });
  };
  return (
    <header className="site-header">
      <nav className="nav-pill" aria-label="Main navigation">
        <Link className="wordmark" href="/">
          <span className="mark">
            <BrandMark size={35} />
          </span>
          <span>
            <strong>OrbitCID</strong>
          </span>
        </Link>
        <div className="account-actions">
          {!isPending && session?.user ? (
            <>
              <Link className="console-link" href="/console">
                Console
              </Link>
              <div
                ref={accountMenuRef}
                className="account-menu-wrap"
                onBlur={(event) => {
                  if (
                    !event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  )
                    setAccountMenu(false);
                }}
              >
                <button
                  ref={accountButtonRef}
                  className="account-chip"
                  aria-label="Account options"
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={accountMenu}
                  aria-controls="account-menu"
                  onClick={() => setAccountMenu((value) => !value)}
                >
                  <Avatar image={session.user.image} name={session.user.name} />
                  <Icon name="chevron" size={15} />
                </button>
                {accountMenu && (
                  <div
                    ref={accountPanelRef}
                    className="account-popover"
                    id="account-menu"
                    role="menu"
                  >
                    <div className="account-popover-identity">
                      <small>Signed in with Google</small>
                      <strong>{session.user.name || "Account"}</strong>
                      <span>{session.user.email}</span>
                    </div>
                    <Link
                      href="/console"
                      role="menuitem"
                      onClick={() => setAccountMenu(false)}
                    >
                      Open console
                    </Link>
                    <button type="button" role="menuitem" onClick={signOut}>
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : isPending ? (
            <span className="session-skeleton" />
          ) : inConsole ? (
            <Link href="/">Home</Link>
          ) : (
            <Link className="ink-button" href="/console">
              Sign in <Icon name="arrow" size={16} />
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
