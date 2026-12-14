// src/shared/components/modals/BackupRestoreModal.jsx
import React, { useRef, useState } from 'react';
import { StandardModal } from './StandardModal';
import { saveBackupFile, parseBackup, getBackupSummary, restoreBackup } from '../../utils/backupUtils';

const SAVE_MESSAGES = {
    shared: 'Backup handed off. Check that the file is where you saved it.',
    downloaded: 'Backup downloaded. Check that the file is in your Downloads.',
    cancelled: 'Backup cancelled. Nothing was saved.'
};

const BackupRestoreModal = ({ isOpen, onClose }) => {
    const fileInputRef = useRef(null);
    const [message, setMessage] = useState('');
    const [pendingBackup, setPendingBackup] = useState(null);

    const handleClose = () => {
        setMessage('');
        setPendingBackup(null);
        onClose();
    };

    const handleSave = async () => {
        setPendingBackup(null);
        try {
            setMessage(SAVE_MESSAGES[await saveBackupFile()]);
        } catch (error) {
            setMessage("Couldn't create the backup. Please try again.");
        }
    };

    const handleFileChosen = async (event) => {
        const file = event.target.files[0];
        event.target.value = ''; // lets the same file be chosen again
        if (!file) return;

        setMessage('');
        setPendingBackup(null);
        try {
            setPendingBackup(parseBackup(await file.text()));
        } catch (error) {
            setMessage(error.message);
        }
    };

    const handleRestore = () => {
        try {
            restoreBackup(pendingBackup);
            window.location.reload();
        } catch (error) {
            setPendingBackup(null);
            setMessage(error.message);
        }
    };

    const summary = pendingBackup && getBackupSummary(pendingBackup);

    return (
        <StandardModal
            isOpen={isOpen}
            onClose={handleClose}
            category="complex"
            title="Back up & restore"
            subtitle="Keep a copy of your knitting safe"
            icon="💾"
            showButtons={false}
        >
            <div className="stack-sm">
                <button onClick={handleSave} className="btn-primary w-full" data-modal-primary>
                    Save a backup
                </button>
                <button onClick={() => fileInputRef.current.click()} className="btn-secondary w-full">
                    Restore from a file
                </button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileChosen}
                    className="hidden"
                />

                {summary && (
                    <div className="card-info">
                        <p className="text-sm text-wool-700 mb-3">
                            Backup from {new Date(summary.exportedAt).toLocaleString()}:{' '}
                            {summary.projects} project(s), {summary.notes} note(s).
                            Restoring replaces everything in the app now.
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => setPendingBackup(null)} className="flex-1 btn-tertiary">
                                Cancel
                            </button>
                            <button onClick={handleRestore} className="flex-1 btn-danger">
                                Replace
                            </button>
                        </div>
                    </div>
                )}

                {message && <p className="text-sm text-wool-600 text-center" role="status">{message}</p>}
            </div>
        </StandardModal>
    );
};

export default BackupRestoreModal;
