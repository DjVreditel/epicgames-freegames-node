import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Switch } from '@astryxdesign/core/Switch';
import { Plus, Users } from 'lucide-react';

import ErrorState from 'shared/components/ErrorState';
import Icon from 'shared/components/Icon';
import PageHead from 'shared/components/PageHead';
import { useScan } from 'shared/context/scan';
import { errorMessage } from 'shared/helpers/errorMessage';
import { useNotify } from 'shared/hooks/useNotify';
import { useResource } from 'shared/hooks/useResource';
import { api } from 'shared/services/api';

import AccountCard from './components/AccountCard';
import AccountSheet from './components/AccountSheet';
import AddSheet from './components/AddSheet';

export default function AccountsPage() {
    const [isAdding, setAdding] = useState(false);
    const [openEmail, setOpenEmail] = useState<string | null>(null);

    const accounts = useResource(api.accounts);
    const scan = useScan();
    const notify = useNotify();
    const { refresh } = accounts;

    const items = accounts.data ?? [];
    const open = items.find(account => account.email === openEmail);
    const needLogin = items.filter(account => account.enabled && account.pendingLogin).length;
    const scanEmail = scan.overview?.scan.email;

    const saveSettings = async (patch: { skipClaimedElsewhere?: boolean; primaryAccount?: string }) => {
        try {
            await api.setSettings(patch);
            await scan.refresh();
        } catch (e) {
            notify(errorMessage(e), 'error');
        }
    };

    useEffect(() => {
        if (scan.finishedCount) void refresh();
    }, [scan.finishedCount, refresh]);

    if (!accounts.data && accounts.error) return <ErrorState message={accounts.error} onRetry={refresh} />;

    return (
        <>
            <PageHead
                eyebrow="Epic Games"
                title="Аккаунты"
                meta={accounts.data && `${items.length} всего${needLogin ? ` · ${needLogin} ждут входа` : ''}`}
                action={
                    <Button
                        label="Добавить"
                        variant="primary"
                        icon={<Icon icon={Plus} size={16} />}
                        onClick={() => setAdding(true)}
                    />
                }
            />

            {!accounts.data && <Skeleton height={240} radius={4} />}

            {accounts.data && !items.length && (
                <div className="panel panel-body">
                    <EmptyState
                        icon={<Icon icon={Users} size={24} />}
                        title="Аккаунтов пока нет"
                        description="Добавьте email аккаунта Epic Games, и бот начнёт забирать раздачи"
                        actions={<Button label="Добавить" variant="primary" onClick={() => setAdding(true)} />}
                    />
                </div>
            )}

            {items.length > 0 && (
                <div className="accounts">
                    {items.map(account => (
                        <AccountCard
                            key={account.email}
                            account={account}
                            isScanning={scan.isRunning && (!scanEmail || scanEmail === account.email)}
                            onOpen={() => setOpenEmail(account.email)}
                        />
                    ))}
                </div>
            )}

            {scan.overview && items.length > 1 && (
                <div className="panel panel-body stack">
                    <Switch
                        label="Не дублировать раздачи"
                        description="Каждую игру бот предложит забрать только на одном аккаунте"
                        value={scan.overview.skipClaimedElsewhere}
                        changeAction={value => saveSettings({ skipClaimedElsewhere: value })}
                    />

                    {scan.overview.skipClaimedElsewhere && (
                        <RadioList
                            label="Главный аккаунт"
                            description="Сначала игры идут на него, остальным достаются те, что ему недоступны"
                            value={scan.overview.primaryAccount ?? items[0].email}
                            onChange={value => void saveSettings({ primaryAccount: value })}
                        >
                            {items.map(account => (
                                <RadioListItem key={account.email} label={account.email} value={account.email} />
                            ))}
                        </RadioList>
                    )}
                </div>
            )}

            <AddSheet
                isOpen={isAdding}
                onClose={() => setAdding(false)}
                onAdded={account => {
                    setAdding(false);
                    accounts.mutate(prev => [...(prev ?? []), account]);
                    void scan.refresh();
                }}
            />

            {open && (
                <AccountSheet
                    account={open}
                    onClose={() => setOpenEmail(null)}
                    onChanged={updated => {
                        accounts.mutate(prev => prev?.map(account => (account.email === open.email ? updated : account)));
                        setOpenEmail(updated.email);
                    }}
                    onRemoved={() => {
                        accounts.mutate(prev => prev?.filter(account => account.email !== open.email));
                        setOpenEmail(null);
                        void scan.refresh();
                    }}
                />
            )}
        </>
    );
}
