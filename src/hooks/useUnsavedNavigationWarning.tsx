import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import LeavePageConfirmDialog from "../components/common/LeavePageConfirmDialog";
import { useBeforeUnloadWarning } from "./useBeforeUnloadWarning";

function isPlainLeftClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export function useUnsavedNavigationWarning(
  shouldWarn: boolean,
  pageName = "this page",
) {
  const navigate = useNavigate();
  const bypassRef = useRef(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  useBeforeUnloadWarning(shouldWarn);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!shouldWarn || bypassRef.current || event.defaultPrevented) return;
      if (!isPlainLeftClick(event)) return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;

      const nextPath = `${url.pathname}${url.search}${url.hash}`;
      const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextPath === currentPath) return;

      event.preventDefault();
      event.stopPropagation();
      setPendingPath(nextPath);
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
    };
  }, [shouldWarn]);

  const stayOnPage = useCallback(() => {
    setPendingPath(null);
  }, []);

  const leavePage = useCallback(() => {
    if (!pendingPath) return;
    bypassRef.current = true;
    setPendingPath(null);
    navigate(pendingPath);
  }, [navigate, pendingPath]);

  return (
    <LeavePageConfirmDialog
      open={Boolean(pendingPath)}
      pageName={pageName}
      onCancel={stayOnPage}
      onConfirm={leavePage}
    />
  );
}
