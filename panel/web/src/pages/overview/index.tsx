import { Skeleton } from '@astryxdesign/core/Skeleton';
import { ExternalLink } from 'lucide-react';

import ActionButton from 'shared/components/ActionButton';
import ErrorState from 'shared/components/ErrorState';
import Icon from 'shared/components/Icon';
import PageHead from 'shared/components/PageHead';
import Section from 'shared/components/Section';
import { useScan } from 'shared/context/scan';
import { useResource } from 'shared/hooks/useResource';
import { api } from 'shared/services/api';
import { openLink, tg } from 'shared/services/telegram';

import GameCard from './components/GameCard';
import ScanCard from './components/ScanCard';
import ScheduleEditor from './components/ScheduleEditor';

export default function OverviewPage() {
    const scan = useScan();
    const games = useResource(api.games);
    const me = useResource(api.me);

    const current = games.data?.filter(game => !game.upcoming) ?? [];
    const upcoming = games.data?.filter(game => game.upcoming) ?? [];

    const openInBrowser = async () => {
        const { url } = await api.browserLink();
        openLink(url);
    };

    if (!scan.overview && scan.error) return <ErrorState message={scan.error} onRetry={scan.refresh} />;

    return (
        <>
            <PageHead
                eyebrow="Epic Games · автосбор"
                title={me.data?.name ? `Привет, ${me.data.name}` : 'Game Claimer'}
                action={
                    tg && (
                        <ActionButton
                            label="Открыть в браузере"
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={ExternalLink} size={16} />}
                            action={openInBrowser}
                        />
                    )
                }
            />

            {scan.overview ? <ScanCard overview={scan.overview} /> : <Skeleton height={220} radius={4} />}

            <Section title="Сейчас бесплатно">
                {!games.data && !games.error && <Skeleton height={240} radius={4} />}
                {games.error && <span className="meta">{games.error}</span>}
                {games.data && !current.length && <span className="meta">Бесплатных раздач сейчас нет</span>}
                {current.length > 0 && (
                    <div className="games">
                        {current.map(game => (
                            <GameCard key={game.url} game={game} />
                        ))}
                    </div>
                )}
            </Section>

            {upcoming.length > 0 && (
                <Section title="Скоро">
                    <div className="games-rail">
                        {upcoming.map(game => (
                            <GameCard key={game.url} game={game} />
                        ))}
                    </div>
                </Section>
            )}

            {scan.overview && (
<ScheduleEditor schedule={scan.overview.schedule} onSaved={scan.refresh} />
            )}
        </>
    );
}
