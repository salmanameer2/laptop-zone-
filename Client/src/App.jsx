import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import CustomerLayout from "./components/layout/CustomerLayout";
import AdminLayout from "./components/admin/AdminLayout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import Home from "./pages/Home";
import Products from "./pages/Products";
import Laptops from "./pages/Laptops";
import Accessories from "./pages/Accessories";
import ProductDetails from "./pages/ProductDetails";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";
import { PrivacyPolicy, TermsOfService } from "./pages/Policies";

/**
 * Admin pages are loaded lazily so their large chunks are only downloaded
 * when an admin actually visits them. The customer storefront stays eager.
 * This is a pure code-splitting change: every route renders the same
 * component as before, just in its own bundle.
 */
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminProductForm = lazy(() => import("./pages/admin/AdminProductForm"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminInventory = lazy(() => import("./pages/admin/AdminInventory"));
const AdminInquiries = lazy(() => import("./pages/admin/AdminInquiries"));
const AdminInquiryDetails = lazy(() =>
  import("./pages/admin/AdminInquiryDetails"),
);
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminNotFound = lazy(() => import("./pages/admin/AdminNotFound"));

function AdminRouteFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-surface px-4 text-center">
      <p className="text-[13px] font-bold text-ink" role="status">
        Loading admin area…
      </p>
    </div>
  );
}

/**
 * Laptop Zone routes.
 * - Customer website uses CustomerLayout.
 * - /admin/login is public; every other /admin route is wrapped in
 *   ProtectedRoute and requires a real backend-confirmed admin session.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<AdminRouteFallback />}>
        <Routes>
        {/* ------------------------------------------------ customer website */}
        <Route element={<CustomerLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:slug" element={<ProductDetails />} />
          <Route path="/laptops" element={<Laptops />} />
          <Route path="/accessories" element={<Accessories />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* ------------------------------------------------------ admin login */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* -------------------------------------------- protected admin shell */}
        <Route element={<ProtectedRoute />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="products/add" element={<AdminProductForm />} />
            <Route path="products/edit/:id" element={<AdminProductForm />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="inventory" element={<AdminInventory />} />
            <Route path="inquiries" element={<AdminInquiries />} />
            <Route path="inquiries/:id" element={<AdminInquiryDetails />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="*" element={<AdminNotFound />} />
          </Route>
        </Route>
      </Routes>
      </Suspense>

      <ToastContainer
        position="top-right"
        autoClose={3500}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss={false}
        draggable
        theme="light"
      />
    </BrowserRouter>
  );
}
