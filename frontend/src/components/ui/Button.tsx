import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Agentica Tier 1 Button (`06_Buttons_System.md` & `16_Component_Inventory.md`).
 *
 * Exact 7 approved variants:
 * `primary`, `secondary`, `outline`, `ghost`, `destructive`, `link`, `darkOutline`
 * Enforces `rounded-md` (8px) radius — zero pill CTAs.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md font-sans font-medium whitespace-nowrap transition-colors duration-ag-fast select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "border border-transparent bg-navy-900 text-fg-inverse shadow-ag-xs hover:bg-navy-800 hover:text-surface-card hover:shadow-ag-sm active:scale-[0.99] active:bg-navy-950 focus-visible:ring-border-token-focus-light focus-visible:ring-offset-surface-card disabled:border-status-disabled-border disabled:bg-status-disabled-bg disabled:text-status-disabled-fg disabled:shadow-none",
        secondary:
          "border border-transparent bg-slate-brand-600 text-surface-card hover:bg-slate-brand-700 hover:shadow-ag-xs active:scale-[0.99] active:bg-slate-brand-800 focus-visible:ring-border-token-focus-light focus-visible:ring-offset-surface-card disabled:border-status-disabled-border disabled:bg-status-disabled-bg disabled:text-status-disabled-fg disabled:shadow-none",
        outline:
          "border border-border-token-default bg-surface-card text-fg-primary shadow-ag-xs hover:border-border-token-strong hover:bg-surface-hover hover:text-fg-primary active:scale-[0.99] active:border-slate-brand-600 active:bg-surface-selected focus-visible:ring-border-token-focus-light focus-visible:ring-offset-surface-card disabled:border-status-disabled-border disabled:bg-surface-subtle disabled:text-status-disabled-fg disabled:shadow-none",
        ghost:
          "border border-transparent bg-transparent text-fg-primary hover:bg-surface-hover hover:text-fg-primary active:scale-[0.99] active:bg-surface-selected focus-visible:ring-border-token-focus-light focus-visible:ring-offset-surface-card disabled:bg-transparent disabled:text-status-disabled-fg",
        destructive:
          "border border-transparent bg-status-error-base text-surface-card hover:bg-status-error-hover hover:shadow-ag-xs active:scale-[0.99] active:bg-status-error-active focus-visible:ring-border-token-focus-light focus-visible:ring-offset-surface-card disabled:border-status-disabled-border disabled:bg-status-disabled-bg disabled:text-status-disabled-fg disabled:shadow-none",
        link: "h-auto border-none bg-transparent p-0 text-fg-link shadow-none underline-offset-4 hover:text-fg-primary hover:underline active:text-navy-950 focus-visible:ring-border-token-focus-light focus-visible:ring-offset-surface-card disabled:text-status-disabled-fg disabled:no-underline",
        darkOutline:
          "border border-border-token-gold bg-transparent text-fg-inverse hover:bg-gold-500/15 hover:text-fg-inverse active:scale-[0.99] active:bg-gold-500/25 focus-visible:ring-border-token-focus-dark focus-visible:ring-offset-navy-900 disabled:border-border-token-dark disabled:bg-transparent disabled:text-status-disabled-fg",
      },
      size: {
        sm: "h-8 gap-1.5 px-3 text-[13px] max-lg:min-h-11",
        md: "h-10 gap-2 px-4 text-sm max-md:min-h-11",
        lg: "h-11 gap-2 px-5 text-[15px]",
        "icon-sm": "h-8 w-8 p-0 max-lg:min-h-11 max-lg:min-w-11",
        "icon-md": "h-10 w-10 p-0 max-lg:min-h-11 max-lg:min-w-11",
        "icon-lg": "h-11 w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;
export type ButtonSize = NonNullable<
  VariantProps<typeof buttonVariants>["size"]
>;

interface BaseButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> {
  readonly variant?: ButtonVariant;
  readonly isLoading?: boolean;
  readonly disabled?: boolean;
  readonly leftIcon?: ReactNode;
  readonly rightIcon?: ReactNode;
}

type StandardSizeButtonProps = BaseButtonProps & {
  readonly size?: "sm" | "md" | "lg";
};

type IconOnlyButtonProps = BaseButtonProps & {
  readonly size: "icon-sm" | "icon-md" | "icon-lg";
  readonly "aria-label": string;
};

export type ButtonProps = StandardSizeButtonProps | IconOnlyButtonProps;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      type = "button",
      isLoading = false,
      disabled = false,
      leftIcon,
      rightIcon,
      children,
      ...props
    },
    ref,
  ) {
    const isDisabled = disabled || isLoading;
    const isIconOnly =
      size === "icon-sm" || size === "icon-md" || size === "icon-lg";
    const spinnerSizeClass = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={cn(
          buttonVariants({ variant, size }),
          isLoading && "cursor-wait opacity-90",
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2
            aria-hidden="true"
            className={cn("shrink-0 animate-spin", spinnerSizeClass)}
          />
        ) : leftIcon ? (
          <span aria-hidden="true" className="inline-flex shrink-0 items-center">
            {leftIcon}
          </span>
        ) : null}
        {isIconOnly && isLoading ? null : children}
        {!isLoading && rightIcon ? (
          <span aria-hidden="true" className="inline-flex shrink-0 items-center">
            {rightIcon}
          </span>
        ) : null}
      </button>
    );
  },
);
