import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default: 'bg-primary text-primary-foreground hover:bg-primary/90',
                destructive:
                    'bg-destructive/20 text-destructive border border-destructive hover:bg-destructive hover:text-white shadow-[0_0_10px_rgba(255,42,95,0.2)]',
                outline:
                    'border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50',

                secondary:
                    'bg-white/5 text-foreground border border-white/10 hover:bg-secondary/20 hover:border-secondary/30 transition-all shadow-sm',

                back: 'text-muted-foreground hover:bg-secondary/15 hover:text-foreground transition-all',

                ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50',
                link: 'text-primary underline-offset-4 hover:underline',

                'glass-icon-blue':
                    'bg-white/5 text-muted-foreground border border-white/10 hover:bg-secondary/20 hover:border-secondary/30 hover:text-secondary transition-all shadow-sm',

                'glass-icon-red':
                    'bg-white/5 text-muted-foreground border border-white/10 hover:bg-destructive/20 hover:border-destructive/30 hover:text-destructive transition-all shadow-sm',

                'neon-primary':
                    'bg-primary/10 border border-primary/40 text-primary shadow-[0_0_10px_rgba(232,28,255,0.3)] hover:bg-primary hover:text-primary-foreground hover:shadow-[0_0_20px_rgba(232,28,255,0.6)]',

                'neon-secondary':
                    'bg-secondary/10 border border-secondary/40 text-secondary shadow-[0_0_10px_rgba(64,201,255,0.3)] hover:bg-secondary hover:text-secondary-foreground hover:shadow-[0_0_20px_rgba(64,201,255,0.6)]',

                'neon-destructive':
                    'bg-destructive/10 border border-destructive/40 text-destructive shadow-[0_0_10px_rgba(255,42,95,0.3)] hover:bg-destructive hover:text-destructive-foreground hover:shadow-[0_0_20px_rgba(255,42,95,0.6)]',

                'neon-glass':
                    'bg-white/5 border border-white/20 text-foreground shadow-[0_0_10px_rgba(255,255,255,0.1)] hover:bg-foreground hover:text-background hover:shadow-[0_0_20px_rgba(255,255,255,0.5)]',
            },
            size: {
                default: 'h-9 px-4 py-2 has-[>svg]:px-3',
                xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
                sm: 'h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5',
                lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
                icon: 'size-9',
                'icon-xs': "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
                'icon-sm': 'size-8',
                'icon-lg': 'size-10',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    }
);

function Button({
    className,
    variant = 'default',
    size = 'default',
    asChild = false,
    ...props
}: React.ComponentProps<'button'> &
    VariantProps<typeof buttonVariants> & {
        asChild?: boolean;
    }) {
    const Comp = asChild ? Slot.Root : 'button';

    return (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };
