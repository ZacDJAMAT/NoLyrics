export default function SurvivalIcon({ className = '' }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
        >
            <defs>
                {/* Dégradé de validation (Vert/Cyan) pour FILLyrics */}
                <linearGradient id="fillGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#4ade80" />
                    <stop offset="100%" stopColor="#40C9FF" />
                </linearGradient>

                {/* Filtre de lueur (Glow) */}
                <filter id="glowSurv" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
            </defs>

            {/* 1. Le fond du document (Le Contrat) */}
            <path
                d="M 25 15 L 80 15 L 95 30 L 95 95 L 25 95 Z"
                fill="url(#fillGradient)"
                opacity="0.1"
                stroke="url(#fillGradient)"
                strokeWidth="2"
            />
            {/* Le coin plié en haut à droite du document */}
            <path d="M 80 15 L 80 30 L 95 30" stroke="url(#fillGradient)" strokeWidth="2" />

            {/* 2. Les lignes de texte (Les paroles) */}
            <rect
                x="35"
                y="40"
                width="50"
                height="4"
                rx="2"
                fill="url(#fillGradient)"
                opacity="0.4"
            />
            <rect
                x="35"
                y="70"
                width="30"
                height="4"
                rx="2"
                fill="url(#fillGradient)"
                opacity="0.4"
            />

            {/* 3. LA LIGNE À TROUS (Le texte coupé) */}
            <rect
                x="35"
                y="55"
                width="15"
                height="4"
                rx="2"
                fill="url(#fillGradient)"
                opacity="0.6"
            />
            <rect
                x="75"
                y="55"
                width="10"
                height="4"
                rx="2"
                fill="url(#fillGradient)"
                opacity="0.6"
            />

            {/* 4. LA PIÈCE MANQUANTE (Qui s'insère) */}
            <rect
                x="54"
                y="52"
                width="17"
                height="10"
                rx="3"
                fill="#4ade80"
                filter="url(#glowSurv)"
                className="drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]"
            />

            {/* 5. La consumation du contrat (Effet de données qui brûlent en bas) */}
            <path
                d="M 25 105 L 35 90 L 45 105 L 55 95 L 65 105 L 75 90 L 85 105 L 95 95"
                stroke="url(#fillGradient)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.5"
                filter="url(#glowSurv)"
            />

            {/* Étincelles de consumation */}
            <circle cx="40" cy="110" r="1.5" fill="#4ade80" filter="url(#glowSurv)" />
            <circle cx="70" cy="112" r="2" fill="#40C9FF" filter="url(#glowSurv)" />
            <circle cx="85" cy="108" r="1" fill="#4ade80" opacity="0.7" />
        </svg>
    );
}
