/**
 * Backup and restore of everything IntelliKnit keeps in localStorage
 */

const BACKUP_APP = 'IntelliKnit';
const BACKUP_VERSION = 1;

// Restore only removes keys that start with one of these.
// Add the prefix here when a feature introduces a new kind of key.
const APP_KEY_PREFIXES = [
    'intelliknit',
    'knitting-progress-',
    'knitting-view-mode-',
    'row-counter-',
    'side-session-',
    'until-length-start-',
    'notepad-view-mode-'
];

const PROJECTS_KEY = 'intelliknit-projects';
const NOTES_KEY = 'intelliknit-notes';

const getAllKeys = (storage) =>
    Array.from({ length: storage.length }, (_, index) => storage.key(index));

const isAppKey = (key) => APP_KEY_PREFIXES.some(prefix => key.startsWith(prefix));

// Every key is exported, so nothing is missed if the prefix list falls behind
export const createBackup = (storage = window.localStorage) => ({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: Object.fromEntries(getAllKeys(storage).map(key => [key, storage.getItem(key)]))
});

const countItems = (data, key) => {
    if (!(key in data)) return 0;
    const items = JSON.parse(data[key]);
    if (!Array.isArray(items)) throw new Error(`${key} is not a list`);
    return items.length;
};

export const getBackupSummary = (backup) => ({
    projects: countItems(backup.data, PROJECTS_KEY),
    notes: countItems(backup.data, NOTES_KEY),
    exportedAt: backup.exportedAt
});

/**
 * Read a backup file's text. Throws an Error with a readable message.
 */
export const parseBackup = (text) => {
    try {
        const backup = JSON.parse(text);
        const isValid = backup?.app === BACKUP_APP
            && backup.version === BACKUP_VERSION
            && backup.data
            && Object.values(backup.data).every(value => typeof value === 'string')
            && (PROJECTS_KEY in backup.data || NOTES_KEY in backup.data);
        if (!isValid) throw new Error('Not a backup');

        getBackupSummary(backup); // throws if projects or notes are damaged
        return backup;
    } catch (error) {
        throw new Error("That file isn't a readable IntelliKnit backup. Nothing was changed.");
    }
};

/**
 * Replace the app's data with the backup. Puts the old data back if writing fails.
 */
export const restoreBackup = (backup, storage = window.localStorage) => {
    const previous = createBackup(storage).data;
    const replaceWith = (data) => {
        getAllKeys(storage).filter(isAppKey).forEach(key => storage.removeItem(key));
        Object.entries(data).forEach(([key, value]) => storage.setItem(key, value));
    };

    try {
        replaceWith(backup.data);
    } catch (error) {
        replaceWith(previous);
        throw new Error("Couldn't restore (storage may be full). Your previous data is still here.");
    }
};

const getBackupFileName = () => {
    const today = new Date();
    const pad = (number) => String(number).padStart(2, '0');
    return `intelliknit-backup-${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}.json`;
};

/**
 * Save the backup as a file. Uses the share sheet where available (iPhone/iPad),
 * otherwise downloads. Returns 'shared', 'downloaded' or 'cancelled'.
 * Must be called directly from a tap.
 */
export const saveBackupFile = async () => {
    const fileName = getBackupFileName();
    const file = new File([JSON.stringify(createBackup())], fileName, { type: 'application/json' });

    if (navigator.canShare?.({ files: [file] })) {
        try {
            await navigator.share({ files: [file] });
            return 'shared';
        } catch (error) {
            if (error.name === 'AbortError') return 'cancelled';
            // Sharing failed for another reason, fall back to a download
        }
    }

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
};
