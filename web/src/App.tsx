import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { RequireAuth } from './components/RequireAuth';
import Login from './pages/Login';
import Register from './pages/Register';
import { Calendar, Landing, ProductDetail, ProductForm, SettingsPage, Shelf } from './pages/placeholders';

export default function App() {
  return (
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
  );
}
