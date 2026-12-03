import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RequireAuth } from './components/RequireAuth';
import { Landing } from './pages/Landing';
import Shelf from './pages/Shelf';

// Trang nặng (form + zod, Recharts, cài đặt) tách chunk riêng, tải khi vào route. Đăng nhập/đăng ký cũng lazy để
// zod + react-hook-form không nằm trong bundle chính (Landing tải nhẹ hơn, Lighthouse mobile).
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ProductForm = lazy(() => import('./pages/ProductForm'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Calendar = lazy(() => import('./pages/Calendar'));
const SettingsPage = lazy(() => import('./pages/Settings'));

export default function App() {
  return (
    // ErrorBoundary ngoài cùng: lỗi render/tải chunk (vd. sau deploy) ở Landing, Login, Register không để lại màn hình
    // trắng; trang trong app có boundary riêng quanh <Outlet /> của AppShell (nav vẫn dùng được).
    // Suspense cho các trang lazy nằm trong AppShell (quanh <Outlet />) để nav không nháy khi tải chunk.
    // Boundary ngoài cùng chỉ cho /login, /register: nền tối trống trong lúc tải chunk (không nháy trắng).
    <ErrorBoundary variant="page">
      <Suspense fallback={<div className="min-h-dvh bg-background" />}>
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
    </ErrorBoundary>
  );
}
