interface OptionGroupProps<T extends string | number> {
    label: string;
    hint?: string;
    value: T;
    options: { value: T; label: string }[];
    onChange: (value: T) => void;
}

export default function OptionGroup<T extends string | number>({
    label,
    hint,
    value,
    options,
    onChange,
}: OptionGroupProps<T>) {
    return (
        <div className="flex min-w-0 flex-col items-center gap-2 md:items-start">
            <span className="font-texte text-xs tracking-widest text-white/50 uppercase">
                {label}
            </span>
            <div
                role="radiogroup"
                aria-label={label}
                className="flex rounded-full border border-white/10 bg-white/5 p-1"
            >
                {options.map((option) => {
                    const isActive = option.value === value;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={isActive}
                            onClick={() => onChange(option.value)}
                            className={`font-texte rounded-full px-3 py-1.5 text-sm transition-all md:px-4 ${
                                isActive
                                    ? 'bg-secondary text-secondary-foreground shadow-[0_0_15px_rgba(64,201,255,0.4)]'
                                    : 'text-white/60 hover:bg-white/10 hover:text-white'
                            }`}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
            {hint && <span className="font-texte text-xs text-white/40">{hint}</span>}
        </div>
    );
}
