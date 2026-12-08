import { useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/client/components/ui/dialog";

/**
 * A dialog around a form. `onSubmit` gets the form's values and returns
 * whether it worked; the dialog closes when it did.
 */
export function FormDialog({
  trigger,
  title,
  submitLabel,
  onSubmit,
  children,
  wide,
}: {
  trigger: ReactElement;
  title: string;
  submitLabel: string;
  onSubmit: (values: FormData) => Promise<unknown>;
  children: ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await onSubmit(new FormData(event.currentTarget));
      if (result !== undefined) setOpen(false);
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className={wide ? "sm:max-w-xl" : "sm:max-w-md"}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          {children}
          <DialogFooter>
            <Button type="submit" pending={pending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function text(values: FormData, name: string): string {
  return String(values.get(name) ?? "").trim();
}
