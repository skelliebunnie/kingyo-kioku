import { lazy, Suspense } from "react";
import { Route, Routes, Navigate } from "react-router";

import SettingsProvider from "./context/SettingsProvider";
import { useSettings } from "./context/SettingsContext";

import SiteHeader from "./components/SiteHeader";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthProvider from "./context/AuthProvider";
import Loader from "./components/Loader";

// GENERAL PAGES
import HomePage from "./pages/HomePage";
import AuthPage from "./pages/AuthPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";

// SIGNED-IN PAGES
import UserInfoPage from "./pages/UserInfoPage";
import ProgressLayout from "./pages/ProgressLayout";
import KanjiProgressPage from "./pages/KanjiProgressPage";
import KanjiSearchPage from "./pages/KanjiSearchPage";
import KanjiDetailPage from "./pages/KanjiDetailPage";
import WordProgressPage from "./pages/WordProgressPage";

const MyListsPage = lazy(() => import("./pages/MyListsPage"));
import ListEditorPage from "./pages/ListEditorPage";
const PublicListsPage = lazy(() => import("./pages/PublicListsPage"));

// FLASHCARD PAGES
import StudyPage from "./pages/StudyPage";
import SiteFooter from "./components/SiteFooter";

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
            
            {/* Making the Kanji search and details available to anyone so they can "demo" a bit about the site */}
            <Route path="/search" element={<KanjiSearchPage />} />
            <Route path="/kanji/:character" element={<KanjiDetailPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<UserInfoPage />} />
              <Route path="/study" element={<StudyPage />} />

              <Route path="/lists" element={<MyListsPage />} />
              <Route path="/lists/public" element={<PublicListsPage />} />
              <Route path="/lists/new" element={<ListEditorPage />} />
              <Route path="/lists/:id/edit" element={<ListEditorPage />} />

              <Route path="/progress" element={<ProgressLayout />}>
                <Route index element={<Navigate to="words" replace />} />
                <Route path="words" element={<WordProgressPage />} />
                <Route path="kanji" element={<KanjiProgressPage />} />
              </Route>
            </Route>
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
