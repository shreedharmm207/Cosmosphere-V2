import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { LandingPage } from './pages/LandingPage';
import { MagazinePage } from './pages/MagazinePage';
import { MagazineReaderPage } from './pages/MagazineReaderPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { EventsPage } from './pages/EventsPage';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { LoginPage } from './pages/LoginPage';
import { CoordinatorDashboard } from './pages/CoordinatorDashboard';
import { FacultyDashboard } from './pages/FacultyDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import { PublicCertificateVerifyPage } from './pages/PublicCertificateVerifyPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-canvas text-charcoal dark:bg-obsidian dark:text-cream font-sans transition-colors duration-300 selection:bg-olive selection:text-canvas dark:selection:bg-sage dark:selection:text-obsidian">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/magazine" element={<MagazinePage />} />
                <Route path="/magazines/:id" element={<MagazineReaderPage />} />
                <Route path="/magazine/:id" element={<MagazineReaderPage />} />
                <Route path="/articles" element={<ArticlesPage />} />
                <Route path="/articles/:slug" element={<ArticleDetailPage />} />
                <Route path="/events" element={<EventsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/coordinator" element={<CoordinatorDashboard />} />
                <Route path="/faculty" element={<FacultyDashboard />} />
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/my-registrations" element={<StudentDashboard />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/verify/:ref" element={<PublicCertificateVerifyPage />} />
                <Route path="/certificates/:ref" element={<PublicCertificateVerifyPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};
