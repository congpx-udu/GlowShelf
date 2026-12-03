import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { RequireAuth } from './components/RequireAuth';
import Login from './pages/Login';
import Register from './pages/Register';
import { Landing } from './pages/Landing';
import Shelf from './pages/Shelf';

// Trang nặng (form + zod, Recharts, cài đặt) tách chunk riêng, tải khi vào route.
const ProductForm = lazy(() => import('./pages/ProductForm'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Calendar = lazy(() => import('./pages/Calendar'));
const SettingsPage = lazy(() => import('./pages/Settings'));

const pageFallback = (
  <div role="status" aria-busy="true" className="grid min-h-64 place-items-center text-muted-foreground">
    Đang tải…
  </div>
);

export default function App() {
  return (
    <Suspense fallback={pageFallback}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route path="/tu-do" element={<Shelf />} />
            <Route path="/them" element={<ProductForm />} />
            <Route path="/sp/:id" element={<ProductDetail />} />
            <Route path="/sp/:id/sua" element={<ProductForm />} />
            <Route path="/lich-sale" element={<Calendar />} />
            <Route path="/cai-dat" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Landing />} />
      </Routes>
    </Suspense>
  );
}
