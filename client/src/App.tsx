import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Layout from './components/Common/Layout';
import ProtectedRoute from './components/Common/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import ListingDetailPage from './pages/ListingDetailPage';
import CreateListingPage from './pages/CreateListingPage';
import ChatPage from './pages/ChatPage';
import ProfilePage from './pages/ProfilePage';
import MyListingsPage from './pages/MyListingsPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import EditProfilePage from './pages/EditProfilePage';
import { VILLAGES } from './data/mockData';
import type { Village } from './types';

function App() {
  const [activeVillage, setActiveVillage] = useState<Village>(VILLAGES[0]);
  const [globalSearch, setGlobalSearch] = useState('');

  return (
    <Router>
      <Routes>
        {/* Marketing / Landing */}
        <Route path="/" element={<LandingPage />} />

        <Route path="/profile/setup" element={<ProtectedRoute requireProfile={false}><ProfileSetupPage /></ProtectedRoute>} />

        {/* Authenticated app shell */}
        <Route
          element={
            <Layout
              activeVillage={activeVillage}
              onSelectVillage={setActiveVillage}
              onSearch={setGlobalSearch}
            >
              <Outlet />
            </Layout>
          }
        >
          {/* Authentication */}
          <Route path="/auth" element={<AuthPage />} />

          <Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>
            <Route path="/feed" element={
                <HomePage
                  searchQuery={globalSearch}
                  activeVillage={activeVillage}
                />
            } />
            <Route path="/listings/:id" element={<ListingDetailPage />} />
            <Route path="/create-listing" element={<CreateListingPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/my-listings" element={<MyListingsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/edit" element={<EditProfilePage />} />
            <Route path="/profile/:id" element={<ProfilePage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/feed" replace />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
