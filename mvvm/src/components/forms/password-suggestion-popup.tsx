import { Button } from "../ui/button";

type PasswordSuggestionPopupProps = {
  suggestion: string;
  copied: boolean;
  onUse: () => void;
  onCopy: () => void;
  onRefresh: () => void;
};

/**
 * Small card shown under the password field on the sign-up form, similar to
 * the "suggest strong password" dropdown browsers show. Rendered by AuthForm,
 * which controls when it is visible.
 */
export function PasswordSuggestionPopup({
  suggestion,
  copied,
  onUse,
  onCopy,
  onRefresh,
}: PasswordSuggestionPopupProps) {
  return (
    <div
      role="region"
      aria-label="Suggested strong password"
      // Keep focus in the password field when the popup is clicked, so the
      // field's blur handler doesn't close the popup before a button fires.
      onMouseDown={(e) => e.preventDefault()}
      className="absolute top-full right-0 left-0 z-20 mt-2 rounded-lg border border-black bg-amber-50 p-3 text-amber-900 shadow-lg dark:border-dark-border dark:bg-dark-card dark:text-dark-muted"
    >
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-800 uppercase dark:text-dark-accent-hover">
        <span aria-hidden="true">🔑</span>
        Suggested strong password
      </p>

      <div
        data-testid="password-suggestion"
        className="rounded-md border border-amber-200 bg-white px-3 py-2 font-mono text-sm tracking-wide break-all text-amber-950 dark:border-dark-border dark:bg-dark-surface dark:text-dark-accent-hover"
      >
        {suggestion}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={onUse}
          className="flex-1 border border-black shadow-md hover:shadow-amber-700"
        >
          Use this password
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCopy}>
          {copied ? "Copied!" : "Copy"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onRefresh}
          aria-label="Suggest a different password"
          title="Suggest a different password"
        >
          <span aria-hidden="true">↻</span>
        </Button>
      </div>
    </div>
  );
}
