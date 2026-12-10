import { useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import { LogIn, Play, Trash2, TriangleAlert } from 'lucide-react';

import ActionButton from 'shared/components/ActionButton';
import Icon from 'shared/components/Icon';
import Notice from 'shared/components/Notice';
import { useScan } from 'shared/context/scan';
import { errorMessage } from 'shared/helpers/errorMessage';
import { useBackButton } from 'shared/hooks/useBackButton';
import { useNotify } from 'shared/hooks/useNotify';
import { api } from 'shared/services/api';
import { type Account } from 'shared/services/api/types';
import { openLink } from 'shared/services/telegram';

import { accountStatus, lastRunText } from 'pages/accounts/helpers/status';

export default function AccountSheet({
    account,
    onClose,
    onChanged,
    onRemoved,
}: {
    account: Account;
    onClose: () => void;
    onChanged: (updated: Account) => void;
    onRemoved: () => void;
}) {
    const [email, setEmail] = useState(account.email);
    const [isConfirming, setConfirming] = useState(false);

    const notify = useNotify();
    const scan = useScan();

    const isEmailChanged = email.trim() !== account.email;
    const status = accountStatus(account);

    const toggle = async (enabled: boolean) => {
        try {
            onChanged(await api.updateAccount(account.email, { enabled }));
        } catch (e) {
            notify(errorMessage(e), 'error');
        }
    };

    const saveEmail = async () => {
        onChanged(await api.updateAccount(account.email, { email: email.trim() }));
        notify('Email изменён, войдите в Epic заново');
    };

    const remove = async () => {
        try {
            await api.removeAccount(account.email);
            notify('Аккаунт удалён');
            onRemoved();
        } catch (e) {
            notify(errorMessage(e), 'error');
        }
    };

    useBackButton(!isConfirming, onClose);

    return (
        <>
            <BottomSheet isOpen onOpenChange={o => !o && onClose()} label={account.email} height="hug">
                <div className="sheet">
                    <div>
                        <div className="sheet-title">{account.email}</div>
                        <div className={`status ${status.tone}`}>{status.label}</div>
                        <div className="sheet-sub">{lastRunText(account)}</div>
                    </div>

                    {account.pendingLogin && (
                        <Button
                            label="Войти в Epic"
                            variant="primary"
                            size="lg"
                            width="100%"
                            icon={<Icon icon={LogIn} size={18} />}
                            onClick={() => account.pendingLogin && openLink(account.pendingLogin.url)}
                        />
                    )}

                    <Switch
                        label="Автосбор"
                        description="Выключенный аккаунт пропускается при проверках"
                        value={account.enabled}
                        changeAction={toggle}
                    />

                    <TextInput label="Email" type="email" value={email} onChange={setEmail} width="100%" />

                    {isEmailChanged && (
                        <>
                            <Notice icon={TriangleAlert} tone="warn">
                                После смены email сохранённый вход в Epic сбросится - понадобится войти заново
                            </Notice>
                            <ActionButton
                                label="Сохранить email"
                                variant="primary"
                                width="100%"
                                isDisabled={!email.trim()}
                                action={saveEmail}
                            />
                        </>
                    )}

                    <ActionButton
                        label="Проверить этот аккаунт"
                        variant="secondary"
                        width="100%"
                        icon={<Icon icon={Play} size={16} />}
                        isDisabled={scan.isRunning || !account.enabled}
                        action={() => scan.start(account.email)}
                    />

                    <Button
                        label="Удалить аккаунт"
                        variant="destructive"
                        width="100%"
                        icon={<Icon icon={Trash2} size={16} />}
                        onClick={() => setConfirming(true)}
                    />
                </div>
            </BottomSheet>

            <AlertDialog
                isOpen={isConfirming}
                onOpenChange={setConfirming}
                title="Удалить аккаунт?"
                description={`${account.email} и сохранённые данные входа в Epic будут удалены без возможности восстановления`}
                cancelLabel="Отмена"
                actionLabel="Удалить"
                actionVariant="destructive"
                onAction={remove}
            />
        </>
    );
}
