import * as React from "react";
import { cn } from "./utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      containerClassName,
      label,
      hint,
      error,
      leftIcon,
      rightElement,
      required,
      id,
      type = "text",
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={cn("flex flex-col gap-1.5 min-w-0", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-ink leading-snug break-words"
          >
            {label}
            {required && (
              <span className="ml-1 text-emergency" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}

        <div className="relative flex items-center min-w-0">
          {leftIcon && (
            <span
              className="pointer-events-none absolute left-3 inline-flex items-center text-ink2"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            type={type}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              "w-full min-h-[42px] rounded-md border bg-surface px-3 py-2 text-base text-ink",
              "placeholder:text-ink2 placeholder:opacity-75",
              "transition-colors duration-150 motion-reduce:transition-none",
              "hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
              "disabled:cursor-not-allowed disabled:opacity-60",
              error ? "border-emergency" : "border-line",
              leftIcon && "pl-10",
              rightElement && "pr-12",
              className
            )}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-1.5 inline-flex items-center">
              {rightElement}
            </div>
          )}
        </div>

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="text-xs font-medium text-emergency leading-snug break-words"
          >
            {error}
          </p>
        ) : (
          hint && (
            <p
              id={hintId}
              className="text-xs text-ink2 leading-snug break-words"
            >
              {hint}
            </p>
          )
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
