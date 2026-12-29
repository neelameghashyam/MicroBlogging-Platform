import { useEffect } from 'react';

const APP_NAME = 'MicroBlog';

// Names the browser tab after the page
export default function usePageTitle(title) {
    useEffect(() => {
        document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
        return () => {
            document.title = APP_NAME;
        };
    }, [title]);
}
