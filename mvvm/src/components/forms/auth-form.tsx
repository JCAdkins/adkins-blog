import { usePathname } from "next/navigation";
import React, { useState, useEffect, ButtonHTMLAttributes } from "react";
import Form from "next/form";

import { Input } from "../ui/input";
import { Label } from "../ui/label";
import Link from "next/link";
import { generateStrongPassword } from "@/lib/generate-password";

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
  const [suggestedPassword, setSuggestedPassword] = useState("");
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

  const handleSuggestPassword = () => {
    const suggestion = generateStrongPassword();
    setPassword(suggestion);
    setConfirmPassword(suggestion);
    setSuggestedPassword(suggestion);
    // Reveal it so the user can see and save it before submitting
    setShowPassword(true);
    setCopied(false);
  };

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (permissions / insecure context); the
      // password is still visible so the user can copy it manually.
      setCopied(false);
    }
  };

  const passwordInputType = isRegisterPage && showPassword ? "text" : "password";
  // The hint/copy button only apply while the field still holds the suggestion
  const isSuggestionActive =
    isRegisterPage && suggestedPassword !== "" && password === suggestedPassword;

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
        />

        {isRegisterPage && (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <button
              type="button"
              onClick={handleSuggestPassword}
              className="font-semibold text-amber-400 hover:underline"
            >
              Suggest a strong password
            </button>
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
                onClick={handleCopyPassword}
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
