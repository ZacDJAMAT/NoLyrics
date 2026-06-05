export default function BuzzerIcon({ className = '' }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
        >
            <defs>
                {/* Dégradé rouge néon pour le buzzer */}
                <linearGradient id="buzzerRed" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FF4D79" />
                    <stop offset="100%" stopColor="#FF2A5F" />
                </linearGradient>

                {/* Filtre de lueur (Glow) */}
                <filter id="glowBuzzer" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
            </defs>

            {/* 1. Ondes de choc au sol */}
            <ellipse
                cx="60"
                cy="85"
                rx="45"
                ry="15"
                stroke="#FF2A5F"
                strokeWidth="1"
                opacity="0.3"
                filter="url(#glowBuzzer)"
            />
            <ellipse
                cx="60"
                cy="85"
                rx="30"
                ry="8"
                stroke="#FF2A5F"
                strokeWidth="2"
                opacity="0.5"
                filter="url(#glowBuzzer)"
            />

            {/* 2. Le Socle sombre */}
            <path
                d="M 25 75 C 25 85, 95 85, 95 75 L 95 82 C 95 92, 25 92, 25 82 Z"
                fill="#1A1A1A"
            />
            <ellipse cx="60" cy="75" rx="35" ry="10" fill="#2A2A2A" />

            {/* 3. Le Dôme Rouge (Le Buzzer) */}
            <path
                d="M 32 70 C 32 40, 88 40, 88 70 C 88 76, 32 76, 32 70 Z"
                fill="url(#buzzerRed)"
                filter="url(#glowBuzzer)"
                className="drop-shadow-[0_0_15px_rgba(255,42,95,0.7)]"
            />

            {/* Reflet lumineux sur le dôme pour l'effet 3D */}
            <path
                d="M 42 55 C 48 48, 72 48, 78 55"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.5"
                filter="url(#glowBuzzer)"
            />

            {/* 4. Éclairs d'énergie (Tension) */}
            <path
                d="M 15 55 L 22 50 L 20 62"
                stroke="#FF2A5F"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.8"
                filter="url(#glowBuzzer)"
            />
            <path
                d="M 105 55 L 98 50 L 100 62"
                stroke="#FF2A5F"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.8"
                filter="url(#glowBuzzer)"
            />
        </svg>
    );
}
