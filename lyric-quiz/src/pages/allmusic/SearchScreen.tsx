import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SharedSearch from '../../components/shared/SharedSearch';
import SongCard from '../../components/shared/SongCard';
import { Song } from '../../types';
import { Button } from '../../components/ui/button';
import { ArrowLeft } from 'lucide-react';
import UserMenuButton from '../../components/layout/UserMenuButton';
import { supabase } from '../../lib/supabase';
import OptionGroup from '../../components/lobby/OptionGroup';
import { AllyricsChrono, CHRONO_LABELS } from '../../lib/gameSettings';

export default function SearchScreen() {
    const navigate = useNavigate();
    const { modeId } = useParams();
    const [chrono, setChrono] = useState<AllyricsChrono>('normal');
    const [bestScores, setBestScores] = useState<Record<string, number>>({});

    const handleDisplayedItemsChange = async (items: any[]) => {
        if (items.length === 0) {
            setBestScores({});
            return;
        }

        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const songIds = items.filter((item) => item.title).map((song) => song.id.toString());
        if (songIds.length === 0) return;

        const { data, error } = await supabase
            .from('game_history')
            .select('song_id, score_percentage')
            .eq('user_id', user.id)
            .in('song_id', songIds);

        if (error) {
            console.error('Erreur lors de la récupération des scores :', error);
            return;
        }

        if (data) {
            const scoresMap: Record<string, number> = {};
            data.forEach((record) => {
                const currentMax = scoresMap[record.song_id] || 0;
                if (record.score_percentage > currentMax) {
                    scoresMap[record.song_id] = record.score_percentage;
                }
            });
            setBestScores(scoresMap);
        }
    };

    const headerChildren = (
        <div className="border-border relative mb-8 flex flex-col items-center border-b pb-8">
            <div className="absolute top-0 left-0 z-20">
                <Button
                    variant="back"
                    onClick={() => navigate('/')}
                    className="font-texte px-2 text-base md:px-3 md:text-lg"
                >
                    <ArrowLeft className="h-5 w-5 md:mr-1" />
                    <span className="hidden sm:inline">Retour au Hub</span>
                </Button>
            </div>
            <div className="absolute top-0 right-0 z-20">
                <UserMenuButton />
            </div>

            <h1 className="font-titre titre-neon-primary mt-12 mb-2 text-center text-5xl tracking-widest drop-shadow-[0_0_20px_rgba(232,28,255,0.4)] sm:text-6xl md:mb-4 md:text-8xl">
                ALLyrics
            </h1>

            <div className="mt-4">
                <OptionGroup
                    label="Chrono"
                    value={chrono}
                    options={(Object.keys(CHRONO_LABELS) as AllyricsChrono[]).map((c) => ({
                        value: c,
                        label: CHRONO_LABELS[c],
                    }))}
                    onChange={setChrono}
                />
            </div>
        </div>
    );

    return (
        <div className="bg-background text-foreground selection:bg-primary selection:text-primary-foreground min-h-screen p-4 pb-12 font-sans md:p-6">
            <SharedSearch
                allowedTabs={['songs']}
                defaultTab="songs"
                headerChildren={headerChildren}
                onDisplayedItemsChange={handleDisplayedItemsChange}
                renderSongCard={(song, isFavorite, onToggleFav) => (
                    <SongCard
                        key={`nallmusic-${song.id}`}
                        song={song as Song}
                        onClick={(s) =>
                            navigate(`/mode/${modeId}/solo/play/${s.id}`, {
                                state: { song: s, chrono },
                            })
                        }
                        bestScore={bestScores[song.id.toString()]}
                        isFavorite={isFavorite}
                        onToggleFavorite={onToggleFav}
                    />
                )}
            />
        </div>
    );
}
