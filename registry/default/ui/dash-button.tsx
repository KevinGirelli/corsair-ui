import { Slot, Slottable } from "@radix-ui/react-slot";
import type { ComponentProps, CSSProperties } from "react";

import { cn } from "@/registry/default/lib/utils";
import { buttonVariants } from "@/registry/default/ui/button";

interface DashButtonProps extends ComponentProps<"button"> {
  size?: "sm" | "default" | "lg";
  /** Render the single child element (a link, for example) with these styles instead. */
  asChild?: boolean;
  /** Colour of the dashed outline. Defaults to the muted foreground. */
  dashColor?: string;
}

/** Half the height of each size, for browsers without container units. */
const RADIUS = { sm: 16, default: 18, lg: 20 };

/**
 * A pill button that trades its fill for a dashed outline on hover and
 * keyboard focus, with the dashes marching around it. The outline is one
 * SVG rectangle whose corners are half the height of its box, a container
 * unit, so it is a pill at any size and nothing is measured. The dashes hold
 * still with `prefers-reduced-motion` and stay paused while the button is at
 * rest.
 *
 * @example
 * <DashButton>Plot a course</DashButton>
 */
function DashButton({
  size = "default",
  asChild = false,
  dashColor,
  className,
  children,
  style,
  ...props
}: DashButtonProps) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="dash-button"
      className={cn(
        buttonVariants({ variant: "secondary", size }),
        "group/dash relative isolate rounded-full hover:bg-transparent focus-visible:bg-transparent",
        className
      )}
      style={{ ...(dashColor ? ({ "--dash-color": dashColor } as CSSProperties) : null), ...style }}
      {...props}
    >
      <span
        aria-hidden="true"
        data-slot="dash-button-outline"
        className="[container-type:size] pointer-events-none absolute inset-0 -z-10 text-[color:var(--dash-color,var(--muted-foreground))] opacity-0 transition-opacity duration-200 group-hover/dash:opacity-100 group-focus-visible/dash:opacity-100 motion-reduce:transition-none"
      >
        <svg className="absolute inset-0 size-full overflow-visible">
          <rect
            width="100%"
            height="100%"
            rx={RADIUS[size]}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="5 3"
            className="motion-safe:animate-dash-march [animation-play-state:paused] [rx:50cqh] group-hover/dash:[animation-play-state:running] group-focus-visible/dash:[animation-play-state:running]"
          />
        </svg>
      </span>
      <Slottable>{children}</Slottable>
    </Comp>
  );
}

export { DashButton, type DashButtonProps };
