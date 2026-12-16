import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'press inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40',
  {
    variants: {
      variant: {
        default:
          'bg-accent text-ink font-semibold shadow-[0_0_0_1px_rgba(255,90,38,0.4),0_8px_24px_-10px_rgba(255,90,38,0.7)] hover:bg-[#ff6e3f]',
        outline: 'border border-border-2 bg-transparent text-slate-100 hover:border-slate-500 hover:bg-surface-2',
        ghost: 'text-slate-400 hover:bg-surface-2 hover:text-slate-100',
        destructive: 'border border-danger/25 bg-danger/10 text-danger hover:bg-danger/20',
        secondary: 'bg-surface-2 text-slate-100 hover:bg-surface-3',
        paper: 'bg-paper text-ink font-semibold hover:bg-white',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-12 px-7 text-[15px]',
        icon: 'h-9 w-9',
        'icon-sm': 'h-7 w-7',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
