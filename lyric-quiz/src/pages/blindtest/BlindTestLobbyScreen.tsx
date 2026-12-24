import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ArtistLobby, { SelectionItem } from '@/components/lobby/ArtistLobby';
import OptionGroup from '@/components/lobby/OptionGroup';
import { createMatch } from '@/lib/multiplayer';
import { getArtistTopTracks } from '@/utils/api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { getRecentBlindTestSessions, RecentGame } from '@/lib/history';
import {
    BlindTestSettings,
    DEFAULT_BLINDTEST_SETTINGS,
    describeBlindTestSettings,
    parseBlindTestSettings,
} from '@/lib/gameSettings';

export default function BlindTestLobbyScreen() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [settings, setSettings] = useState<BlindTestSettings>(DEFAULT_BLINDTEST_SETTINGS);
    const [recentGames, setRecentGames] = useState<RecentGame[]>([]);
    const [isLoadingRecent, setIsLoadingRecent] = useState(true);
    const [isCreatingMatch, setIsCreatingMatch] = useState(false);

    const handleCreateMultiplayerMatch = async (
        finalSelection: SelectionItem[],
        matchSettings: BlindTestSettings
    ) => {
        if (!user) return;
        setIsCreatingMatch(true);

        try {
            const artists = finalSelection.filter((item) => item.type === 'artist');
            const artistIds = artists.map((a) => a.data.id);
            const tracksArrays = await Promise.all(
                artistIds.map((id) => getArtistTopTracks(id, 50))
            );

            const validTracks = tracksArrays
                .flat()
                .filter((track) => track.preview && track.preview.trim() !== '');

            if (validTracks.length === 0) {
                alert('Aucun extrait audio disponible pour ces artistes.');
                setIsCreatingMatch(false);
                return;
            }

            const shuffledPlaylist = validTracks
                .sort(() => Math.random() - 0.5)
                .slice(0, matchSettings.songCount);

            let hostUsername = 'Joueur Inconnu';
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('username')
                    .eq('id', user.id)
                    .single();
                if (data?.username) hostUsername = data.username;
            } catch (e) {}

            const matchId = await createMatch(
                user.id,
                hostUsername,
                shuffledPlaylist,
                finalSelection,
                'match',
                matchSettings
            );

            if (matchId) {
                navigate(`/mode/blindtest/multi/${matchId}`);
            } else {
                alert('Erreur lors de la création du match.');
            }
        } catch (err) {
            console.error('Erreur création multi :', err);
            alert('Erreur lors de la création.');
        } finally {
            setIsCreatingMatch(false);
        }
    };

    useEffect(() => {
        const fetchRecentGames = async () => {
            setIsLoadingRecent(true);
            const games = await getRecentBlindTestSessions(user);
            setRecentGames(games);
            setIsLoadingRecent(false);
        };
        fetchRecentGames();
    }, [user]);

    const handleStartGame = (finalSelection: SelectionItem[], gameSettings: BlindTestSettings) => {
        navigate('/mode/blindtest/play', {
            state: { selection: finalSelection, settings: gameSettings },
        });
    };

    return (
        <ArtistLobby<BlindTestSettings>
            title="BLIND TEST"
            cardKeyPrefix="bt"
            recentGames={recentGames}
            isLoadingRecent={isLoadingRecent}
            parseSettings={parseBlindTestSettings}
            describeSettings={describeBlindTestSettings}
            onSolo={(sel, s) => handleStartGame(sel, s ?? settings)}
            onOnline={(sel, s) => handleCreateMultiplayerMatch(sel, s ?? settings)}
            isCreatingMatch={isCreatingMatch}
            options={
                <div className="flex flex-col items-center justify-center gap-6 md:flex-row md:justify-start md:gap-12">
                    <OptionGroup
                        label="Titres"
                        value={settings.songCount}
                        options={[10, 20, 30].map((n) => ({ value: n, label: String(n) }))}
                        onChange={(songCount) =>
                            setSettings((prev) => ({
                                ...prev,
                                songCount: songCount as BlindTestSettings['songCount'],
                            }))
                        }
                    />
                    <OptionGroup
                        label="Temps de réponse"
                        value={settings.answerTime}
                        options={[15, 20, 30].map((n) => ({ value: n, label: `${n} s` }))}
                        onChange={(answerTime) =>
                            setSettings((prev) => ({
                                ...prev,
                                answerTime: answerTime as BlindTestSettings['answerTime'],
                            }))
                        }
                    />
                </div>
            }
        />
    );
}
