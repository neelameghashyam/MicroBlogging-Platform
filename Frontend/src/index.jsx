import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './MIcro-Blog-App/App';
import AuthProvider from './MIcro-Blog-App/components/AuthProvider';

ReactDOM.createRoot(document.getElementById('root')).render(
    <BrowserRouter>
        <AuthProvider>
            <App />
        </AuthProvider>
    </BrowserRouter>
);
