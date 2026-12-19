"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import ConfirmDialog, {
  type ConfirmOptions,
} from "@/components/ui/ConfirmDialog";

// วิธีใช้:
//   const { confirm, dialog } = useConfirm();
//   if (!(await confirm({ title: "ลบไหม?", tone: "danger" }))) return;
//   ... แล้วใส่ {dialog} ไว้ในหน้าจอของ component นั้น
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOptions(opts);
      }),
    []
  );

  function close(ok: boolean) {
    resolver.current?.(ok);
    resolver.current = null;
    setOptions(null);
  }

  const dialog: ReactNode = options ? (
    <ConfirmDialog
      {...options}
      onConfirm={() => close(true)}
      onCancel={() => close(false)}
    />
  ) : null;

  return { confirm, dialog };
}