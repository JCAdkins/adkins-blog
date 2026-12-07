import { usePathname } from "next/navigation";
import React, { useState, useEffect, ButtonHTMLAttributes } from "react";
import Form from "next/form";

import { Input } from "../ui/input";
import { Label } from "../ui/label";
import Link from "next/link";
import { generateStrongPassword } from "@/lib/generate-password";
import { PasswordSuggestionPopup } from "./password-suggestion-popup";

// Tells Safari and password managers that support `passwordrules` what the
// sign-up form requires, so their own generated passwords pass validation.
const PASSWORD_RULES_ATTR = {
  passwordrules:
    "minlength: 12; required: lower; required: upper; required: digit; required: [!@#$%^&*?];",
} as Record<string, string>;

export function AuthForm({
  action,
  children,
  defaultEmail = "",
}: {
  action: NonNullable<
    string | ((formData: FormData) => void | Promise<void>) | undefined
  >;
  children: React.ReactNode;
  defaultEmail?: string;
}) {
  const isRegisterPage = usePathname().includes("/register");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordsMatch, setPasswordsMatch] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [usedSuggestion, setUsedSuggestion] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isRegisterPage) {
      setPasswordsMatch(password === confirmPassword);
    }
  }, [password, confirmPassword, isRegisterPage]);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  const copyToClipboard = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (permissions / insecure context); the
      // password is still visible so the user can copy it manually.
      setCopied(false);
    }
  };

  // Suggest only while the password field is empty, like browser managers do.
  const openSuggestionPopup = () => {
    if (!isRegisterPage || password !== "") return;
    if (!popupOpen) {
      setSuggestion(generateStrongPassword());
      setCopied(false);
    }
    setPopupOpen(true);
  };

  const handleUseSuggestion = () => {
    setPassword(suggestion);
    setConfirmPassword(suggestion);
    setUsedSuggestion(suggestion);
    // Reveal it so the user can see and save it before submitting
    setShowPassword(true);
    setPopupOpen(false);
    setCopied(false);
  };

  const handleRefreshSuggestion = () => {
    setSuggestion(generateStrongPassword());
    setCopied(false);
  };

  const handlePasswordGroupBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    // Stay open while focus moves between the field and the popup's buttons
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setPopupOpen(false);
    }
  };

  const handlePasswordGroupKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
  ) => {
    if (e.key === "Escape") setPopupOpen(false);
  };

  const passwordInputType =
    isRegisterPage && showPassword ? "text" : "password";
  const showPopup =
    isRegisterPage && popupOpen && password === "" && suggestion !== "";
  // The hint and Copy link only apply while the field still holds the suggestion
  const isSuggestionActive =
    isRegisterPage && usedSuggestion !== "" && password === usedSuggestion;

  return (
    <Form action={action} className="flex flex-col gap-3 px-4 sm:px-16">
      <div className="flex flex-col gap-1">
        <Label
          htmlFor="email"
          className="font-normal dark:text-zinc-600 text-amber-200"
        >
          Email Address
        </Label>

        <Input
          id="email"
          name="email"
          className="bg-muted text-md md:text-sm"
          type="email"
          placeholder="user@acme.com"
          autoComplete="email"
          required
          autoFocus
          defaultValue={defaultEmail}
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label
            htmlFor="password"
            className="font-normal dark:text-zinc-600 text-amber-200"
          >
            Password
          </Label>
        </div>

        <div
          className="relative"
          onBlur={handlePasswordGroupBlur}
          onKeyDown={handlePasswordGroupKeyDown}
        >
          <Input
            id="password"
            name="password"
            className="bg-muted text-md md:text-sm"
            type={passwordInputType}
            placeholder="*********"
            autoComplete={isRegisterPage ? "new-password" : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onFocus={openSuggestionPopup}
            onClick={openSuggestionPopup}
            {...(isRegisterPage ? PASSWORD_RULES_ATTR : {})}
          />

          {showPopup && (
            <PasswordSuggestionPopup
              suggestion={suggestion}
              copied={copied}
              onUse={handleUseSuggestion}
              onCopy={() => copyToClipboard(suggestion)}
              onRefresh={handleRefreshSuggestion}
            />
          )}
        </div>

        {isRegisterPage && (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="text-amber-200 hover:underline"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
            {isSuggestionActive && (
              <button
                type="button"
                onClick={() => copyToClipboard(password)}
                aria-label="Copy password"
                className="text-amber-200 hover:underline"
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            )}
          </div>
        )}

        {isSuggestionActive && (
          <p role="status" className="mt-1 text-sm text-amber-200">
            Save this password in your password manager before you continue.
          </p>
        )}
      </div>

      {isRegisterPage && (
        <>
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="confirm-password"
              className="font-normal dark:text-zinc-600 text-amber-200"
            >
              Confirm Password
            </Label>

            <Input
              id="confirm-password"
              name="confirm-password"
              className="bg-muted text-md md:text-sm"
              type={passwordInputType}
              placeholder="Re-enter password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {!passwordsMatch && (
              <p className="text-sm text-red-500 mt-1">
                Passwords do not match.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <Label
              htmlFor="username"
              className="font-normal dark:text-zinc-600 text-amber-200"
            >
              Username
            </Label>
            <Input
              id="username"
              name="username"
              className="bg-muted text-md md:text-sm"
              type="text"
              placeholder="Choose a username"
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label
              htmlFor="first_name"
              className="font-normal dark:text-zinc-600 text-amber-200"
            >
              First Name (Optional)
            </Label>
            <Input
              id="first_name"
              name="first_name"
              className="bg-muted text-md md:text-sm"
              type="text"
              placeholder="First Name"
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label
              htmlFor="last_name"
              className="font-normal dark:text-zinc-600 text-amber-200"
            >
              Last Name (Optional)
            </Label>
            <Input
              id="last_name"
              name="last_name"
              className="bg-muted text-md md:text-sm"
              type="text"
              placeholder="Last Name"
            />
          </div>
        </>
      )}

      <div className="mt-2 w-full flex justify-center">
        {React.cloneElement(
          children as React.ReactElement<
            ButtonHTMLAttributes<HTMLButtonElement>
          >,
          {
            disabled: isRegisterPage && !passwordsMatch,
          },
        )}
      </div>
      {isRegisterPage ? (
        <p className="mt-4 text-center text-sm text-amber-200">
          {"Already have an account? "}
          <Link
            href="/login"
            className="font-semibold text-amber-400 hover:underline "
          >
            Sign in
          </Link>
          {" instead."}
        </p>
      ) : (
        <div className="flex flex-col text-center text-sm text-amber-200">
          <Link
            href="/forgot-password"
            className="hover:underline text-amber-400"
          >
            Forgot password?
          </Link>
          <div className="mt-2">
            {"Don't have an account? "}
            <Link
              href="/register"
              className="font-semibold  hover:underline text-amber-400"
            >
              Sign up
            </Link>
            {" for free."}
          </div>
        </div>
      )}
    </Form>
  );
}
