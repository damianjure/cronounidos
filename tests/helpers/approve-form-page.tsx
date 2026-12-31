// The page tests/approve-form-clicks.test.ts opens in Chrome: the real form,
// with an action that only writes down what it was sent.
import { createRoot } from "react-dom/client";
import { ApproveForm } from "@/components/personas/approve-form";
import type { FormResult } from "@/components/keep-form";

type Setup = Omit<Parameters<typeof ApproveForm>[0], "action" | "children"> & {
  /** Refuses every send with this message, as a failed save does. */
  refuse?: string;
};

declare global {
  interface Window {
    sent: Record<string, string>[];
    showForm: (setup: Setup) => void;
  }
}

window.sent = [];
window.showForm = ({ refuse, ...props }) => {
  const action = async (form: FormData): Promise<FormResult | void> => {
    window.sent.push(
      Object.fromEntries(
        [...form.entries()].map(([key, value]) => [key, String(value)]),
      ),
    );
    if (refuse) return { message: refuse };
  };
  createRoot(document.getElementById("root")!).render(
    <ApproveForm {...props} action={action} />,
  );
};
