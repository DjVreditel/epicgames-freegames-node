import { useState } from 'react';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';

import { errorMessage } from 'shared/helpers/errorMessage';
import { useBackButton } from 'shared/hooks/useBackButton';
import { useNotify } from 'shared/hooks/useNotify';
import { api } from 'shared/services/api';
import { type Account } from 'shared/services/api/types';

export default function AddSheet({
    isOpen,
    onClose,
    onAdded,
}: {
    isOpen: boolean;
    onClose: () => void;
    onAdded: (account: Account) => void;
}) {
    const [email, setEmail] = useState('');
    const [error, setError] = useState<string | null>(null);

    const notify = useNotify();

    const submit = async () => {
        try {
            const account = await api.addAccount(email.trim());
            notify('Аккаунт добавлен');
            setEmail('');
            setError(null);
            onAdded(account);
        } catch (e) {
            setError(errorMessage(e));
        }
    };

    useBackButton(isOpen, onClose);

    return (
        <BottomSheet isOpen={isOpen} onOpenChange={o => !o && onClose()} label="Новый аккаунт" height="hug">
            <div className="sheet">
                <div>
                    <div className="sheet-title">Новый аккаунт</div>
                    <div className="sheet-sub">Email аккаунта Epic Games. После добавления бот попросит войти в Epic</div>
                </div>
                <TextInput
                    label="Email"
                    type="email"
                    value={email}
                    onChange={next => {
                        setEmail(next);
                        setError(null);
                    }}
                    placeholder="player@example.com"
                    hasAutoFocus
                    enterKeyHint="done"
                    onEnter={() => email.trim() && void submit()}
                    status={error ? { type: 'error', message: error } : undefined}
                    width="100%"
                />
                <Button
                    label="Добавить"
                    variant="primary"
                    size="lg"
                    width="100%"
                    isDisabled={!email.trim()}
                    clickAction={submit}
                />
            </div>
        </BottomSheet>
    );
}
