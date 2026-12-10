import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { TriangleAlert } from 'lucide-react';

import ActionButton from 'shared/components/ActionButton';
import Notice from 'shared/components/Notice';
import Section from 'shared/components/Section';
import { plural } from 'shared/helpers/format';
import { useNotify } from 'shared/hooks/useNotify';
import { api } from 'shared/services/api';
import { type Schedule } from 'shared/services/api/types';

import { HOURS, MAX_SAFE_GAP, PRESETS } from './constants/presets';
import { longestGap } from './helpers/longestGap';

export default function ScheduleEditor({ schedule, onSaved }: { schedule: Schedule; onSaved: () => Promise<void> }) {
    const [draft, setDraft] = useState<Schedule | null>(null);

    const notify = useNotify();

    const value = draft ?? schedule;
    const gap = longestGap(value.hours);
    const minute = String(value.minute).padStart(2, '0');
    const isChanged = value.minute !== schedule.minute || value.hours.join() !== schedule.hours.join();

    const toggleHour = (hour: number) =>
        setDraft(prev => {
            const base = prev ?? schedule;
            const hours = base.hours.includes(hour)
                ? base.hours.filter(h => h !== hour)
                : [...base.hours, hour].sort((a, b) => a - b);
            return { ...base, hours };
        });

    const save = async () => {
        await api.setSchedule(value);
        await onSaved();
        setDraft(null);
        notify('Расписание сохранено');
    };

    return (
        <Section
            title="Расписание"
            aside={
                <span className="meta">
                    {value.hours.length} {plural(value.hours.length, 'раз', 'раза', 'раз')} в сутки
                </span>
            }
        >
            <div className="panel panel-body stack">
                <div className="presets">
                    {PRESETS.map(preset => (
                        <Button
                            key={preset.label}
                            label={preset.label}
                            size="sm"
                            variant={preset.hours.join() === value.hours.join() ? 'primary' : 'secondary'}
                            onClick={() => setDraft({ ...value, hours: preset.hours })}
                        />
                    ))}
                </div>

                <div className="hours" role="group" aria-label="Часы запуска">
                    {HOURS.map(hour => (
                        <ToggleButton
                            key={hour}
                            label={`${String(hour).padStart(2, '0')}:${minute}`}
                            size="sm"
                            isPressed={value.hours.includes(hour)}
                            onPressedChange={() => toggleHour(hour)}
                        />
                    ))}
                </div>

                <NumberInput
                    label="Минута запуска"
                    value={value.minute}
                    min={0}
                    max={59}
                    width={160}
                    onChange={next => setDraft({ ...value, minute: next })}
                />

                {gap > MAX_SAFE_GAP && (
                    <Notice icon={TriangleAlert} tone="warn">
                        Перерыв между запусками до {gap} ч, а вход в Epic живёт около 8 ч. Запускайте хотя бы раз в{' '}
                        {MAX_SAFE_GAP} ч, иначе бот будет просить войти заново
                    </Notice>
                )}

                <div className="actions">
                    {isChanged && <Button label="Отмена" variant="secondary" onClick={() => setDraft(null)} />}
                    <ActionButton
                        label="Сохранить расписание"
                        variant="primary"
                        isDisabled={!isChanged || !value.hours.length}
                        action={save}
                    />
                </div>
            </div>
        </Section>
    );
}
