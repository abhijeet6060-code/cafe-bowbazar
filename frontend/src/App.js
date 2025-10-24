import { useState, useEffect, useRef } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';

// Import components
import Landing from '@/components/Landing';
import Dashboard from '@/components/Dashboard';
import ArtistDashboard from '@/components/ArtistDashboard';
import AdminDashboard from '@/components/AdminDashboard';
import Player from '@/components/Player';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Axios interceptor for auth
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentSong, setCurrentSong] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const response = await axios.get(`${API}/auth/me`);
        setUser(response.data);
      } catch (error) {
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setCurrentSong(null);
    setQueue([]);
    setIsPlaying(false);
    toast.success('Logged out successfully');
  };

  const playSong = async (song) => {
    setCurrentSong(song);
    setIsPlaying(true);
    
    // Increment play count
    try {
      await axios.post(`${API}/songs/${song.id}/play`);
    } catch (error) {
      console.error('Failed to increment play count:', error);
    }
  };

  const addToQueue = (song) => {
    if (!queue.find(s => s.id === song.id)) {
      setQueue([...queue, song]);
      toast.success(`${song.title} added to queue`);
    }
  };

  const playNext = () => {
    if (queue.length > 0) {
      const nextSong = queue[0];
      setQueue(queue.slice(1));
      playSong(nextSong);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-50 to-cyan-50">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-sky-500"></div>
      </div>
    );
  }

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              !user ? (
                <Landing setUser={setUser} />
              ) : user.role === 'admin' ? (
                <Navigate to="/admin" replace />
              ) : user.role === 'artist' ? (
                <Navigate to="/artist" replace />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/dashboard"
            element={
              user && user.role === 'user' ? (
                <Dashboard
                  user={user}
                  logout={logout}
                  playSong={playSong}
                  addToQueue={addToQueue}
                  currentSong={currentSong}
                />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="/artist"
            element={
              user && (user.role === 'artist' || user.role === 'admin') ? (
                <ArtistDashboard
                  user={user}
                  logout={logout}
                  playSong={playSong}
                  addToQueue={addToQueue}
                />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="/admin"
            element={
              user && user.role === 'admin' ? (
                <AdminDashboard user={user} logout={logout} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
        </Routes>
        {currentSong && (
          <Player
            song={currentSong}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            onNext={playNext}
            queue={queue}
            setQueue={setQueue}
          />
        )}
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
