import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
export function Panel({
  title,
  close,
  children,
  closeLabel,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  closeLabel: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  function dismiss() {
    const dialog = ref.current;
    if (!dialog || dialog.classList.contains("closing")) return;
    dialog.classList.add("closing");
    const exit = dialog.getAnimations().find(
      animation => animation instanceof CSSAnimation && animation.animationName === "fade-out",
    );
    if (!exit) return close();
    const finish = () => {
      if (dialog.open) close();
    };
    exit.finished.then(finish, finish);
  }
  useEffect(() => {
    const dlg = ref.current;
    const prior = document.activeElement as HTMLElement;
    dlg?.showModal();
    return () => {
      dlg?.close();
      prior?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="panel"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            dismiss();
        }
      }}
    >
      <div className="panel-head">
        <h2>{title}</h2>
        <button
          className="icon"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={dismiss}
        >
          <X />
        </button>
      </div>
      <div className="panel-body">{children}</div>
    </dialog>
  );
}
