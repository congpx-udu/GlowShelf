import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { createQueryClient } from './lib/queries';
import { installPreloadErrorReload } from './lib/chunkReload';
import './styles/fonts.css';
import './styles/index.css';

// Chunk lazy của bản deploy cũ không còn (404): tải lại trang một lần để lấy bản mới.
installPreloadErrorReload();

const queryClient = createQueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
