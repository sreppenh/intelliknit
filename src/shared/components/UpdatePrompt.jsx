// src/shared/components/UpdatePrompt.jsx
import React, { useEffect, useState } from 'react';
import { registerServiceWorker, applyUpdate } from '../utils/serviceWorkerRegistration';

const UpdatePrompt = () => {
    const [waitingWorker, setWaitingWorker] = useState(null);

    useEffect(() => {
        registerServiceWorker(setWaitingWorker);
    }, []);

    if (!waitingWorker) return null;

    return (
        <div className="fixed bottom-0 left-0 right-0 z-40 p-4" role="status">
            <div className="card-highlight max-w-md mx-auto">
                <p className="text-sm text-wool-700 mb-3 text-center">
                    A new version of IntelliKnit is ready.
                </p>
                <div className="flex gap-3">
                    <button onClick={() => setWaitingWorker(null)} className="flex-1 btn-tertiary">
                        Later
                    </button>
                    <button onClick={() => applyUpdate(waitingWorker)} className="flex-1 btn-primary">
                        Update
                    </button>
                </div>
            </div>
        </div>
    );
};

export default UpdatePrompt;
