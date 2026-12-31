import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PhoneUploadPage} from './components/PhoneUploadPage.tsx';
import './index.css';

const params = new URLSearchParams(window.location.search);
const phoneUploadSessionId = params.get('phone-upload');

createRoot(document.getElementById('root')!).render(
  phoneUploadSessionId ? (
    <PhoneUploadPage sessionId={phoneUploadSessionId} />
  ) : (
    <App />
  )
);
