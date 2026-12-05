import { lazy, Suspense } from "react";
import { Route, Routes, Navigate } from "react-router";

import SettingsProvider from "./context/SettingsProvider";
import { useSettings } from "./context/SettingsContext";

import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import Loader from "./components/Loader";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthProvider from "./context/AuthProvider";


// GENERAL PAGES
import HomePage from "./pages/HomePage";
import AuthPage from "./pages/AuthPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import KanjiSearchPage from "./pages/KanjiSearchPage";
import KanjiDetailPage from "./pages/KanjiDetailPage";
import NotFoundPage_404 from "./pages/NotFoundPage_404";

// SIGNED-IN PAGES
import UserInfoPage from "./pages/User/UserInfoPage";
import ProgressLayout from "./pages/User/ProgressLayout";
import KanjiProgressPage from "./pages/User/KanjiProgressPage";
import WordProgressPage from "./pages/User/WordProgressPage";

const MyListsPage = lazy(() => import("./pages/User/MyListsPage"));
const PublicListsPage = lazy(() => import("./pages/User/PublicListsPage"));
import ListEditorPage from "./pages/User/ListEditorPage";

// FLASHCARD PAGES
import KanjiStudyPage from "./pages/User/KanjiStudyPage";

// ADMIN PAGES
import AdminRoute from "./components/AdminRoute";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import AdminSentencePage from "./pages/Admin/AdminSentencePage";
const AdminSentenceEditorPage = lazy(
  () => import("./pages/Admin/AdminSentenceEditorPage"),
);
import AdminWordPage from "./pages/Admin/AdminWordPage";
const AdminWordEditorPage = lazy(
  () => import("./pages/Admin/AdminWordEditorPage"),
);

const AppShell = () => {
  const { wrapperClasses } = useSettings(); // e.g. "dark-theme jp-handwritten colorblind-levels-theme"

  return (
    <div className={`page-wrapper ${wrapperClasses}`}>
      <SiteHeader />
      <main className="site-content">
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/404" element={<NotFoundPage_404 />} />

            {/* Making the Kanji search and details available to anyone so they can "demo" a bit about the site */}
            <Route path="/search" element={<KanjiSearchPage />} />
            <Route path="/kanji/:character" element={<KanjiDetailPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<UserInfoPage />} />
              <Route path="/study" element={<KanjiStudyPage />} />

              <Route path="/lists" element={<MyListsPage />} />
              <Route path="/lists/public" element={<PublicListsPage />} />
              <Route path="/lists/new" element={<ListEditorPage />} />
              <Route path="/lists/:id/edit" element={<ListEditorPage />} />

              <Route path="/progress" element={<ProgressLayout />}>
                <Route index element={<Navigate to="words" replace />} />
                <Route path="words" element={<WordProgressPage />} />
                <Route path="kanji" element={<KanjiProgressPage />} />
              </Route>

              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route
                  path="/admin/sentences"
                  element={<AdminSentencePage />}
                />
                <Route
                  path="/admin/sentences/new"
                  element={<AdminSentenceEditorPage />}
                />
                <Route
                  path="/admin/sentences/:id/edit"
                  element={<AdminSentenceEditorPage />}
                />
              </Route>
              
              <Route path="/admin/words" element={<AdminWordPage />} />
              <Route path="/admin/words/new" element={<AdminWordEditorPage />} />
              <Route
                path="/admin/words/:id/edit"
                element={<AdminWordEditorPage />}
              />
            </Route>

            {/* Redirect unknown client-side routes to /404 */}
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Routes>
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
};

const App = () => {
  return (
    <SettingsProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </SettingsProvider>
  );
};

export default App;
