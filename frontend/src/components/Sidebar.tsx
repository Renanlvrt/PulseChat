import { useState } from 'react';
import { useUserStore, useMessageStore } from '../stores';
import { joinGroup, requestUserList, requestGroupList } from '../services/websocket';

interface SidebarProps {
    username: string;
    onClose: () => void;
    onLogout: () => void;
}

export function Sidebar({ username, onClose, onLogout }: SidebarProps) {
    const [activeTab, setActiveTab] = useState<'users' | 'groups'>('users');
    const [showCreateGroup, setShowCreateGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');

    const { onlineUsers, groups, myGroups } = useUserStore();
    const { currentMode, setMode, unreadCounts } = useMessageStore();

    const handleSelectBroadcast = () => {
        setMode({ type: 'broadcast' });
        onClose();
    };

    const handleSelectUser = (user: string) => {
        setMode({ type: 'private', recipient: user });
        onClose();
    };

    const handleSelectGroup = (groupName: string) => {
        setMode({ type: 'group', groupName });
        onClose();
    };

    const handleCreateGroup = (e: React.FormEvent) => {
        e.preventDefault();
        if (newGroupName.trim()) {
            joinGroup(newGroupName.trim());
            setNewGroupName('');
            setShowCreateGroup(false);
        }
    };

    const handleRefresh = () => {
        requestUserList();
        requestGroupList();
    };

    const getUnreadCount = (channel: string) => unreadCounts[channel] || 0;

    const isCurrentChannel = (channel: string) => {
        if (currentMode.type === 'broadcast' && channel === 'broadcast') return true;
        if (currentMode.type === 'private' && channel === `dm:${currentMode.recipient}`) return true;
        if (currentMode.type === 'group' && channel === `group:${currentMode.groupName}`) return true;
        return false;
    };

    return (
        <div className="h-full flex flex-col bg-white dark:bg-dark-surface1 border-r border-gray-200 dark:border-dark-surface3">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-surface3">
                <div className="flex items-center gap-3">
                    <div className="avatar avatar-md">
                        {username.charAt(0).toUpperCase()}
                        <span className="status-dot status-online" />
                    </div>
                    <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{username}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Online</p>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    <button
                        onClick={handleRefresh}
                        className="btn-icon"
                        aria-label="Refresh lists"
                    >
                        <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                    </button>
                    <button
                        onClick={onLogout}
                        className="btn-icon"
                        aria-label="Logout"
                    >
                        <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                    </button>
                    <button
                        onClick={onClose}
                        className="btn-icon lg:hidden"
                        aria-label="Close sidebar"
                    >
                        <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Broadcast channel */}
            <button
                onClick={handleSelectBroadcast}
                className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${isCurrentChannel('broadcast')
                        ? 'bg-primary-50 dark:bg-primary-900/20 border-l-4 border-primary-500'
                        : 'hover:bg-gray-50 dark:hover:bg-dark-surface2 border-l-4 border-transparent'
                    }`}
            >
                <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900 flex items-center justify-center">
                    <svg className="w-5 h-5 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                    </svg>
                </div>
                <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white">Broadcast</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">Everyone online</p>
                </div>
                {getUnreadCount('broadcast') > 0 && (
                    <span className="px-2 py-0.5 text-xs font-medium bg-primary-500 text-white rounded-full">
                        {getUnreadCount('broadcast')}
                    </span>
                )}
            </button>

            {/* Tabs */}
            <div className="flex border-b border-gray-200 dark:border-dark-surface3">
                <button
                    onClick={() => setActiveTab('users')}
                    className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'users'
                            ? 'text-primary-600 dark:text-primary-400 border-b-2 border-primary-500'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                >
                    Users ({onlineUsers.length})
                </button>
                <button
                    onClick={() => setActiveTab('groups')}
                    className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'groups'
                            ? 'text-primary-600 dark:text-primary-400 border-b-2 border-primary-500'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                >
                    Groups ({myGroups.length})
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto scrollbar-thin">
                {activeTab === 'users' ? (
                    <div className="py-2">
                        {onlineUsers.length === 0 ? (
                            <p className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                                No other users online
                            </p>
                        ) : (
                            onlineUsers
                                .filter(user => user !== username)
                                .map(user => {
                                    const channel = `dm:${user}`;
                                    const unread = getUnreadCount(channel);

                                    return (
                                        <button
                                            key={user}
                                            onClick={() => handleSelectUser(user)}
                                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${isCurrentChannel(channel)
                                                    ? 'bg-primary-50 dark:bg-primary-900/20'
                                                    : 'hover:bg-gray-50 dark:hover:bg-dark-surface2'
                                                }`}
                                        >
                                            <div className="avatar avatar-sm">
                                                {user.charAt(0).toUpperCase()}
                                                <span className="status-dot status-online" />
                                            </div>
                                            <span className="flex-1 font-medium text-gray-900 dark:text-white truncate">
                                                {user}
                                            </span>
                                            {unread > 0 && (
                                                <span className="px-2 py-0.5 text-xs font-medium bg-primary-500 text-white rounded-full">
                                                    {unread}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })
                        )}
                    </div>
                ) : (
                    <div className="py-2">
                        {/* Create group button */}
                        <button
                            onClick={() => setShowCreateGroup(true)}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-primary-600 dark:text-primary-400 hover:bg-gray-50 dark:hover:bg-dark-surface2 transition-colors"
                        >
                            <div className="w-8 h-8 rounded-full border-2 border-dashed border-primary-400 flex items-center justify-center">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            </div>
                            <span className="font-medium">Create or Join Group</span>
                        </button>

                        {/* Create group form */}
                        {showCreateGroup && (
                            <form onSubmit={handleCreateGroup} className="px-4 py-2">
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={newGroupName}
                                        onChange={(e) => setNewGroupName(e.target.value)}
                                        placeholder="Group name..."
                                        className="input text-sm py-2"
                                        autoFocus
                                    />
                                    <button type="submit" className="btn-primary px-3 py-2">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setShowCreateGroup(false)}
                                        className="btn-secondary px-3 py-2"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* Group list */}
                        {myGroups.length === 0 && !showCreateGroup ? (
                            <p className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                                You haven't joined any groups yet
                            </p>
                        ) : (
                            myGroups.map(groupName => {
                                const channel = `group:${groupName}`;
                                const unread = getUnreadCount(channel);
                                const groupInfo = groups.find(g => g.name === groupName);

                                return (
                                    <button
                                        key={groupName}
                                        onClick={() => handleSelectGroup(groupName)}
                                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${isCurrentChannel(channel)
                                                ? 'bg-primary-50 dark:bg-primary-900/20'
                                                : 'hover:bg-gray-50 dark:hover:bg-dark-surface2'
                                            }`}
                                    >
                                        <div className="w-8 h-8 rounded-lg bg-primary-100 dark:bg-primary-900 flex items-center justify-center">
                                            <svg className="w-4 h-4 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                            </svg>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-gray-900 dark:text-white truncate">{groupName}</p>
                                            {groupInfo && (
                                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                                    {groupInfo.memberCount} members
                                                </p>
                                            )}
                                        </div>
                                        {unread > 0 && (
                                            <span className="px-2 py-0.5 text-xs font-medium bg-primary-500 text-white rounded-full">
                                                {unread}
                                            </span>
                                        )}
                                    </button>
                                );
                            })
                        )}

                        {/* Available groups to join */}
                        {groups.filter(g => !myGroups.includes(g.name)).length > 0 && (
                            <>
                                <div className="px-4 py-2 mt-4">
                                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Available Groups
                                    </p>
                                </div>
                                {groups
                                    .filter(g => !myGroups.includes(g.name))
                                    .map(group => (
                                        <button
                                            key={group.name}
                                            onClick={() => joinGroup(group.name)}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-dark-surface2 transition-colors"
                                        >
                                            <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-dark-surface3 flex items-center justify-center">
                                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                                </svg>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-gray-600 dark:text-gray-300 truncate">{group.name}</p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                                    {group.memberCount} members
                                                </p>
                                            </div>
                                            <span className="text-xs text-primary-600 dark:text-primary-400 font-medium">
                                                Join
                                            </span>
                                        </button>
                                    ))}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
