import { Gamepad2 } from 'lucide-react';

import Icon from 'shared/components/Icon';
import { day, dayTime } from 'shared/helpers/format';
import { type FreeGame } from 'shared/services/api/types';
import { openLink } from 'shared/services/telegram';

export default function GameCard({ game }: { game: FreeGame }) {
    return (
        <a
            className={`game${game.upcoming ? ' upcoming' : ''}`}
            href={game.url}
            target="_blank"
            rel="noreferrer"
            onClick={e => {
                e.preventDefault();
                openLink(game.url);
            }}
        >
            <div className="game-cover">
                {game.image ? <img src={game.image} alt="" loading="lazy" /> : <Icon icon={Gamepad2} size={40} />}
            </div>
            <div className="game-info">
                <span className="game-badge">{game.upcoming ? 'Скоро' : 'Бесплатно'}</span>
                <span className="game-title">{game.title}</span>
                <span className="game-dates">
                    {game.upcoming ? `с ${day(game.startsAt)}` : `до ${dayTime(game.endsAt)}`}
                </span>
            </div>
        </a>
    );
}
