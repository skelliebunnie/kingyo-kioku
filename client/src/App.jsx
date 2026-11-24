import { Route, Routes, Navigate } from "react-router";

import SettingsProvider from "./context/SettingsProvider";
import { useSettings } from "./context/SettingsContext";

import SiteHeader from "./components/SiteHeader";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthProvider from "./context/AuthProvider";

// GENERAL PAGES
import HomePage from "./pages/HomePage";
import AuthPage from "./pages/AuthPage";
import AboutPage from './pages/AboutPage';

// SIGNED-IN PAGES
import UserInfoPage from "./pages/UserInfoPage";
import MyListsPage from "./pages/MyListsPage";
import ListEditorPage from "./pages/ListEditorPage";
import ProgressLayout from './pages/ProgressLayout';
import KanjiProgressPage from './pages/KanjiProgressPage';
import WordProgressPage from './pages/WordProgressPage';

// FLASHCARD PAGES
import StudyPage from "./pages/StudyPage";
import SiteFooter from "./components/SiteFooter";

const AppShell = () => {
  const { wrapperClasses } = useSettings();   // e.g. "dark jp-handwritten"

  return (
    <div className={`page-wrapper ${wrapperClasses}`}>
      <SiteHeader />
      <main className="site-content">
      <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/about" element={<AboutPage />} />

            {/* Everything inside here requires a signed-in user */}
            <Route element={<ProtectedRoute />}>
            
              <Route path="/profile" element={<UserInfoPage />} />
              <Route path="/study" element={<StudyPage />} />
              <Route path="/lists" element={<MyListsPage />} />
              <Route path="/lists/new" element={<ListEditorPage />} />
              <Route path="/lists/:id/edit" element={<ListEditorPage />} />
              
              <Route path="/progress" element={<ProgressLayout />}>
                <Route index element={<Navigate to="words" replace />} />
                <Route path="words" element={<WordProgressPage />} />
                <Route path="kanji" element={<KanjiProgressPage />} />
              </Route>
              
              <Route path="/progress" element={<ProgressLayout />}>
                <Route index element={<Navigate to="words" replace />} />
                <Route path="words" element={<WordProgressPage />} />
                <Route path="kanji" element={<KanjiProgressPage />} />
                {/* <Route path="kanji/:character" element={<KanjiDetailPage />} /> */}
              </Route>
              
            </Route>
            
          </Routes>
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
