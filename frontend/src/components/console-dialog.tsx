import { useEffect, useRef } from "react";
import { Icon } from "./icons";

export function ConsoleDialog({
  title,
  children,
  locked = false,
  close,
}: {
  title: string;
  children: React.ReactNode;
  locked?: boolean;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="console-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) close();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          type="button"
          aria-label="Close dialog"
          disabled={locked}
          onClick={close}
        >
          <Icon name="x" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function bytes(size: number) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  const unit = Math.min(4, Math.floor(Math.log2(Math.max(1, size)) / 10));
  return (
    (size / 1024 ** unit).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    }) +
    " " +
    units[unit]
  );
}
