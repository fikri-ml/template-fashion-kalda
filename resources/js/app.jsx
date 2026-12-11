import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import ToastContainer from './Components/ToastContainer';
import { ToastProvider } from './Contexts/ToastContext';

createInertiaApp({
    title: (title) => (title ? `${title} — KALDA` : 'KALDA'),
    resolve: (name) => {
        const pages = import.meta.glob('./Pages/**/*.jsx', { eager: true });
        return pages[`./Pages/${name}.jsx`];
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <ToastProvider>
                <App {...props} />
                <ToastContainer />
            </ToastProvider>,
        );
    },
    progress: {
        color: '#111111',
    },
});
