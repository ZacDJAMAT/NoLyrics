export const Storage = {
    setItem: (key: string, value: string): void => {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            console.warn("Le stockage local n'est pas disponible.");
        }
    },

    getItem: (key: string): string | null => {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    },

    removeItem: (key: string): void => {
        try {
            localStorage.removeItem(key);
        } catch (e) {
            console.warn("Le stockage local n'est pas disponible.");
        }
    },

    setGuestStatus: (isGuest: boolean): void => {
        if (isGuest) {
            Storage.setItem('isGuest', 'true');
        } else {
            Storage.removeItem('isGuest');
        }
    },

    getGuestStatus: (): boolean => {
        return Storage.getItem('isGuest') === 'true';
    },

    getGuestHistory: (): any[] => {
        const history = Storage.getItem('guest_history');
        return history ? JSON.parse(history) : [];
    },

    addGuestHistory: (historyData: any): void => {
        const currentHistory = Storage.getGuestHistory();
        currentHistory.push(historyData);
        Storage.setItem('guest_history', JSON.stringify(currentHistory));
    },
};
