import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@agentic-markdown/ui/ui/dialog";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { literalName } from "@/client/fence-language-edit";
import { prepareFenceLanguage } from "@/client/inline-format-input";
import { useRegisterCommands } from "@/commands";

type Edit = NonNullable<ReturnType<typeof prepareFenceLanguage>>;

export function FenceLanguageDialog() {
  const [edit, setEdit] = useState<Edit>();
  const [name, setName] = useState("");
  const [failed, setFailed] = useState(false);
  const [invalidPaste, setInvalidPaste] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  useRegisterCommands(
    {
      editFenceLanguage: (capture) => {
        const target = prepareFenceLanguage(capture);
        if (edit) return;
        if (!target) {
          toast.error("代码块状态已变化，请重新选择。");
          return;
        }
        composing.current = false;
        setName(target.language);
        setFailed(false);
        setInvalidPaste(false);
        setEdit(target);
      },
    },
    true,
    { editFenceLanguage: () => !edit }
  );

  if (!edit) return null;
  const error = failed
    ? "无法应用修改，请关闭后重新选择代码块。"
    : invalidPaste
      ? "请粘贴单行语言名，最多 64 个字符。"
      : !name && edit.hasMetadata
        ? "语言名后还有附加信息。请保留语言名，或直接编辑围栏首行。"
        : name && !literalName(name)
          ? "请以英文字母或数字开头，只用英文、数字和 _ + . # -，最多 64 个字符。"
          : "";
  const disabled = !!error || name === edit.language;
  function close() {
    edit?.cancel();
    setEdit(undefined);
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
          input.current?.select();
        }}
        onEscapeKeyDown={(event) => {
          if (composing.current || event.isComposing || event.keyCode === 229)
            event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (
            document.activeElement === document.body &&
            !document.querySelector('[role="dialog"], [role="alertdialog"]')
          )
            edit.restoreFocus();
        }}
      >
        <DialogTitle>修改代码块语言</DialogTitle>
        <DialogDescription>
          只修改语言名，保留代码和附加信息。未知语言按纯文本显示。
        </DialogDescription>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (disabled || composing.current) return;
            if (edit.apply(name)) close();
            else setFailed(true);
          }}
        >
          <label className="grid gap-1.5 text-sm">
            语言名
            <input
              ref={input}
              value={name}
              className="focus-visible:outline-ring rounded-md border px-3 py-2 font-mono"
              placeholder="例如 js、python、c++"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={!!error}
              onPaste={(event) => {
                // A single-line input otherwise silently joins pasted lines.
                const value = event.clipboardData.getData("text/plain");
                if (value.length > 64 || /[\r\n]/.test(value)) {
                  event.preventDefault();
                  setInvalidPaste(true);
                }
              }}
              onChange={(event) => {
                setInvalidPaste(false);
                setName(event.currentTarget.value);
              }}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (composing.current ||
                    event.nativeEvent.isComposing ||
                    event.keyCode === 229)
                )
                  event.preventDefault();
              }}
            />
          </label>
          {error && (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              className="hover:bg-muted rounded-md border px-3 py-2"
              type="button"
              onClick={close}
            >
              取消
            </button>
            <button
              className="bg-primary text-primary-foreground rounded-md px-3 py-2 disabled:opacity-50"
              type="submit"
              disabled={disabled}
            >
              确认
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
