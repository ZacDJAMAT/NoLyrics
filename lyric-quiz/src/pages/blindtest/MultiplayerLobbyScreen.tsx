import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
    abandonMatch,
    getRoundDriverId,
    joinMatch,
    startMatch,
    subscribeToMatch,
} from '@/lib/multiplayer';
import {
    describeBlindTestSettings,
    describeFillyricsSettings,
    parseBlindTestSettings,
    parseFillyricsSettings,
} from '@/lib/gameSettings';
import { MultiplayerMatch, PlayerState } from '@/types';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Check, Copy, Loader2, Play, User as UserIcon, Users } from 'lucide-react';

export default function MultiplayerLobbyScreen() {
    const { matchId } = useParams<{ matchId: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isFill = !!matchId?.startsWith('fill_');
    const basePath = isFill ? '/mode/fillyrics' : '/mode/blindtest';

    const [match, setMatch] = useState<MultiplayerMatch | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isJoining, setIsJoining] = useState(false);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const fetchMatch = async () => {
            if (!matchId) return;

            const { data, error } = await supabase
                .from('multiplayer_matches')
                .select('*')
                .eq('id', matchId)
                .single();

            if (error || !data) {
                alert("Ce salon n'existe pas ou est terminé.");
                navigate(basePath);
                return;
            }

            if (data.status === 'finished') {
                alert("Cette partie est terminée et n'est plus accessible.");
                navigate(basePath);
                return;
            }

            setMatch(data as MultiplayerMatch);
            setIsLoading(false);

            if (data.status === 'playing') {
                navigate(`${basePath}/multi/${matchId}/play`);
            }
        };

        fetchMatch();
    }, [matchId, navigate, basePath]);

    useEffect(() => {
        if (!matchId) return;

        const unsubscribe = subscribeToMatch(matchId, (updatedMatch) => {
            setMatch((prev) =>
                prev
                    ? {
                          ...prev,
                          ...updatedMatch,
                          playlist: prev.playlist ?? updatedMatch.playlist,
                          artists_selection:
                              updatedMatch.artists_selection || prev.artists_selection,
                      }
                    : updatedMatch
            );

            if (updatedMatch.status === 'playing') {
                navigate(`${basePath}/multi/${matchId}/play`);
            }
        });

        return () => unsubscribe();
    }, [matchId, navigate, basePath]);

    const hasJoinedNow = !!(
        user &&
        match?.players[user.id] &&
        !match.players[user.id].has_abandoned
    );

    useEffect(() => {
        if (!matchId || !user || !hasJoinedNow) return;
        const handleUnload = () => {
            abandonMatch(matchId, user.id);
        };
        window.addEventListener('pagehide', handleUnload);
        return () => window.removeEventListener('pagehide', handleUnload);
    }, [matchId, user, hasJoinedNow]);

    const handleLeave = async () => {
        if (matchId && user && hasJoinedNow) await abandonMatch(matchId, user.id);
        navigate(basePath);
    };

    const settingsLabel = useMemo(
        () =>
            isFill
                ? describeFillyricsSettings(parseFillyricsSettings(match?.settings))
                : describeBlindTestSettings(parseBlindTestSettings(match?.settings)),
        [isFill, match?.settings]
    );

    const handleCopyLink = () => {
        const inviteLink = window.location.href;
        navigator.clipboard.writeText(inviteLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleJoin = async () => {
        if (!user || !matchId) return;
        setIsJoining(true);

        let guestUsername = 'Joueur Inconnu';
        try {
            const { data } = await supabase
                .from('profiles')
                .select('username')
                .eq('id', user.id)
                .single();
            if (data?.username) guestUsername = data.username;
        } catch (e) {}

        const success = await joinMatch(matchId, user.id, guestUsername);
        if (!success) {
            alert('Impossible de rejoindre ce salon.');
            setIsJoining(false);
        }
    };

    const handleStartGame = async () => {
        if (!matchId) return;
        if (isFill) await startMatch(matchId, 20, 'transition');
        else await startMatch(matchId, parseBlindTestSettings(match?.settings).answerTime);
    };

    if (isLoading || !match) {
        return (
            <div className="bg-background flex min-h-screen items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-white/30" />
            </div>
        );
    }

    const driverId = getRoundDriverId(match);
    const canStart = !!user && user.id === driverId;
    const hasJoined = hasJoinedNow;
    const playersList = (Object.values(match.players) as PlayerState[]).filter(
        (p) => !p.has_abandoned
    );
    const artists = (match.artists_selection ?? []) as {
        id: string;
        name: string;
        image: string;
    }[];

    return (
        <div className="bg-background text-foreground relative flex min-h-screen flex-col items-center p-6 pt-24">
            <Button
                variant="ghost"
                onClick={handleLeave}
                className="font-texte absolute top-6 left-6"
            >
                <ArrowLeft className="mr-2 h-5 w-5" /> Quitter
            </Button>

            <div className="animate-in zoom-in-95 flex w-full max-w-2xl flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-8 shadow-2xl backdrop-blur-md">
                <Users className="text-secondary mb-4 h-16 w-16 drop-shadow-[0_0_15px_rgba(64,201,255,0.5)]" />
                <h1 className="font-titre mb-2 text-center text-4xl text-white">
                    {isFill ? 'SALON FILLYRICS' : 'SALON MULTIJOUEUR'}
                </h1>
                <p className="font-texte mb-8 tracking-widest text-white/50 uppercase">
                    {playersList.length} Joueur{playersList.length > 1 ? 's' : ''} dans le salon
                </p>

                {artists.length > 0 && (
                    <div className="mb-8 flex flex-col items-center gap-3">
                        <div className="flex flex-wrap justify-center gap-2">
                            {artists.map((artist) => (
                                <img
                                    key={artist.id}
                                    src={artist.image}
                                    alt={artist.name}
                                    title={artist.name}
                                    className="h-12 w-12 rounded-full border-2 border-black object-cover shadow-lg"
                                />
                            ))}
                        </div>
                        <p className="font-texte text-xs tracking-wider text-white/50 uppercase">
                            {settingsLabel}
                        </p>
                    </div>
                )}

                <div className="mb-8 flex w-full max-w-md items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
                    <span className="flex-1 truncate pl-2 font-mono text-sm text-white/50">
                        {window.location.href}
                    </span>
                    <Button
                        onClick={handleCopyLink}
                        variant={copied ? 'default' : 'secondary'}
                        className={`shrink-0 ${copied ? 'bg-green-500 hover:bg-green-600' : ''}`}
                    >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                </div>

                <div className="mb-8 grid w-full grid-cols-2 gap-4 md:grid-cols-3">
                    {playersList.map((p) => (
                        <div
                            key={p.id}
                            className="relative flex flex-col items-center rounded-xl border border-white/10 bg-white/5 p-4"
                        >
                            {p.id === driverId && (
                                <span className="bg-secondary text-secondary-foreground absolute -top-3 rounded-full px-2 py-1 text-[10px] font-bold tracking-wider uppercase">
                                    Chef
                                </span>
                            )}
                            <UserIcon className="mb-2 h-10 w-10 text-white/50" />
                            <span className="font-titre w-full truncate text-center text-lg text-white">
                                {p.username}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="mt-4 w-full max-w-md">
                    {canStart ? (
                        <Button
                            onClick={handleStartGame}
                            className="font-titre bg-destructive hover:bg-destructive/80 w-full rounded-full px-8 py-6 text-xl text-white shadow-[0_0_30px_rgba(255,42,95,0.5)] transition-all hover:scale-105"
                        >
                            <Play className="mr-2 h-6 w-6" />
                            LANCER LA PARTIE
                        </Button>
                    ) : !hasJoined ? (
                        <Button
                            onClick={handleJoin}
                            disabled={isJoining}
                            className="font-titre bg-secondary hover:bg-secondary/80 text-secondary-foreground w-full rounded-full px-8 py-6 text-xl shadow-[0_0_30px_rgba(64,201,255,0.5)] transition-all hover:scale-105"
                        >
                            {isJoining ? (
                                <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                            ) : (
                                <Check className="mr-2 h-6 w-6" />
                            )}
                            REJOINDRE LA PARTIE
                        </Button>
                    ) : (
                        <div className="text-secondary flex animate-pulse items-center justify-center gap-3 rounded-full border border-white/10 bg-white/5 p-4">
                            <Loader2 className="h-5 w-5 animate-spin" />
                            <span className="font-texte tracking-widest uppercase">
                                En attente du chef...
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
