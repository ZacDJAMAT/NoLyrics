export default function MarathonIcon({ className = '' }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
        >
            <defs>
                {/* Dégradé principal néon (Violet vers Rose) */}
                <linearGradient id="neonGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#E81CFF" />
                    <stop offset="100%" stopColor="#40C9FF" />
                </linearGradient>

                {/* Filtre de lueur (Glow) */}
                <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="6" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
            </defs>

            {/* Arrière-plan subtil : Cercles d'ondes */}
            <circle
                cx="60"
                cy="60"
                r="50"
                stroke="url(#neonGradient)"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.2"
            />
            <circle
                cx="60"
                cy="60"
                r="35"
                stroke="url(#neonGradient)"
                strokeWidth="1"
                opacity="0.1"
            />

            {/* La piste d'endurance (Route sinueuse) */}
            <path
                d="M 20 100 C 50 100, 30 60, 60 60 C 90 60, 70 20, 100 20"
                stroke="url(#neonGradient)"
                strokeWidth="8"
                strokeLinecap="round"
                filter="url(#glow)"
                className="drop-shadow-[0_0_15px_rgba(232,28,255,0.6)]"
            />

            {/* Ligne de frappe (curseur) sur la route */}
            <rect
                x="85"
                y="10"
                width="4"
                height="20"
                rx="2"
                fill="#FFFFFF"
                transform="rotate(25 85 10)"
                filter="url(#glow)"
            />

            {/* Étoiles / Notes de réussite autour */}
            <path
                d="M 25 45 L 30 30 L 45 25 L 30 20 L 25 5 Z"
                fill="#40C9FF"
                opacity="0.6"
                filter="url(#glow)"
            />
            <path
                d="M 95 85 L 100 75 L 110 70 L 100 65 L 95 55 Z"
                fill="#E81CFF"
                opacity="0.6"
                filter="url(#glow)"
            />
        </svg>
    );
}
