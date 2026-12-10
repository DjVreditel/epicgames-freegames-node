import { Button } from '@astryxdesign/core/Button';
import { Spinner } from '@astryxdesign/core/Spinner';
import { ChevronRight, LogIn } from 'lucide-react';

import Icon from 'shared/components/Icon';
import { type Account } from 'shared/services/api/types';
import { openLink } from 'shared/services/telegram';

import { accountStatus, lastRunText } from 'pages/accounts/helpers/status';

export default function AccountCard({
    account,
    isScanning,
    onOpen,
}: {
    account: Account;
    isScanning: boolean;
    onOpen: () => void;
}) {
    const status = accountStatus(account);

    return (
        <div className={`panel account${account.enabled ? '' : ' disabled'}`}>
            <button type="button" className="account-main" onClick={onOpen}>
                <span className="avatar">{account.email.slice(0, 1).toUpperCase()}</span>
                <span className="row-main">
                    <span className="row-title">{account.email}</span>
                    <span className={`status ${status.tone}`}>{status.label}</span>
                    <span className="row-sub">{lastRunText(account)}</span>
                </span>
                <span className="row-end">
                    {isScanning && <Spinner size="sm" />}
                    <Icon icon={ChevronRight} />
                </span>
            </button>
            {account.pendingLogin && (
                <div className="account-login">
                    <Button
                        label="Войти в Epic"
                        variant="primary"
                        width="100%"
                        icon={<Icon icon={LogIn} size={16} />}
                        onClick={() => account.pendingLogin && openLink(account.pendingLogin.url)}
                    />
                </div>
            )}
        </div>
    );
}
