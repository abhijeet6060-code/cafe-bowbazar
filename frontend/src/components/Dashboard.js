import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Music, LogOut, Plus, Play, List, Search, Headphones } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Dashboard({ user, logout, playSong, addToQueue, currentSong }) {
  const [songs, setSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [playlistSongs, setPlaylistSongs] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [songsRes, playlistsRes, genresRes] = await Promise.all([
        axios.get(`${API}/songs`),
        axios.get(`${API}/playlists`),
        axios.get(`${API}/genres`),
      ]);
      
      setSongs(songsRes.data);
      setPlaylists(playlistsRes.data);
      setGenres(genresRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const createPlaylist = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${API}/playlists`, {
        name: newPlaylistName,
        description: newPlaylistDesc,
      });
      
      setPlaylists([...playlists, response.data]);
      setNewPlaylistName('');
      setNewPlaylistDesc('');
      toast.success('Playlist created!');
    } catch (error) {
      toast.error('Failed to create playlist');
    }
  };

  const addSongToPlaylist = async (playlistId, songId) => {
    try {
      await axios.post(`${API}/playlists/${playlistId}/songs/${songId}`);
      toast.success('Song added to playlist!');
    } catch (error) {
      toast.error('Failed to add song');
    }
  };

  const viewPlaylist = async (playlist) => {
    try {
      const response = await axios.get(`${API}/playlists/${playlist.id}/songs`);
      setPlaylistSongs(response.data);
      setSelectedPlaylist(playlist);
    } catch (error) {
      toast.error('Failed to load playlist songs');
    }
  };

  const filteredSongs = songs.filter(song => {
    const matchesSearch = song.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         song.artist_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGenre = selectedGenre === 'all' || song.genre === selectedGenre;
    return matchesSearch && matchesGenre;
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-sky-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-32">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl">
                <Headphones className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-600 to-cyan-600 bg-clip-text text-transparent">
                Listener
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">Welcome, <span className="font-semibold">{user.full_name}</span></span>
              <Button
                onClick={logout}
                variant="outline"
                data-testid="logout-button"
                className="flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="browse" className="w-full">
          <TabsList className="mb-8">
            <TabsTrigger value="browse" data-testid="browse-tab" className="flex items-center gap-2">
              <Music className="h-4 w-4" />
              Browse Music
            </TabsTrigger>
            <TabsTrigger value="playlists" data-testid="playlists-tab" className="flex items-center gap-2">
              <List className="h-4 w-4" />
              My Playlists
            </TabsTrigger>
          </TabsList>

          {/* Browse Tab */}
          <TabsContent value="browse" data-testid="browse-content">
            <div className="space-y-6">
              {/* Search & Filter */}
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <Input
                    data-testid="search-input"
                    placeholder="Search songs or artists..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 bg-white"
                  />
                </div>
                <select
                  data-testid="genre-filter"
                  value={selectedGenre}
                  onChange={(e) => setSelectedGenre(e.target.value)}
                  className="px-4 py-2 border rounded-lg bg-white"
                >
                  <option value="all">All Genres</option>
                  {genres.map(genre => (
                    <option key={genre} value={genre}>{genre}</option>
                  ))}
                </select>
              </div>

              {/* Songs Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredSongs.map((song, index) => (
                  <Card
                    key={song.id}
                    data-testid={`song-card-${index}`}
                    className="group hover:shadow-xl transition-all duration-300 bg-white/90 backdrop-blur-sm border-0 overflow-hidden"
                    style={{ animationDelay: `${index * 0.05}s` }}
                  >
                    <div className="relative aspect-square bg-gradient-to-br from-sky-400 to-cyan-400 overflow-hidden">
                      {song.cover_image_url ? (
                        <img src={song.cover_image_url} alt={song.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Music className="h-20 w-20 text-white/50" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <Button
                          size="sm"
                          data-testid={`play-song-${index}`}
                          onClick={() => playSong(song)}
                          className="bg-white text-sky-600 hover:bg-sky-50"
                        >
                          <Play className="h-4 w-4" />
                        </Button>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button size="sm" variant="outline" className="bg-white/90">
                              <Plus className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Add to Playlist</DialogTitle>
                              <DialogDescription>Choose a playlist to add this song</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-2">
                              {playlists.map(playlist => (
                                <Button
                                  key={playlist.id}
                                  variant="outline"
                                  className="w-full justify-start"
                                  onClick={() => addSongToPlaylist(playlist.id, song.id)}
                                >
                                  {playlist.name}
                                </Button>
                              ))}
                            </div>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                    <CardContent className="p-4">
                      <h3 className="font-semibold text-gray-900 truncate">{song.title}</h3>
                      <p className="text-sm text-gray-600 truncate">{song.artist_name}</p>
                      {song.genre && (
                        <span className="inline-block mt-2 px-2 py-1 bg-sky-100 text-sky-700 text-xs rounded-full">
                          {song.genre}
                        </span>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {filteredSongs.length === 0 && (
                <div className="text-center py-12">
                  <Music className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No songs found</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Playlists Tab */}
          <TabsContent value="playlists" data-testid="playlists-content">
            <div className="space-y-6">
              {/* Create Playlist */}
              <Dialog>
                <DialogTrigger asChild>
                  <Button data-testid="create-playlist-button" className="bg-gradient-to-r from-sky-500 to-cyan-500">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Playlist
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Playlist</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={createPlaylist} className="space-y-4">
                    <div>
                      <Label>Playlist Name</Label>
                      <Input
                        data-testid="playlist-name-input"
                        value={newPlaylistName}
                        onChange={(e) => setNewPlaylistName(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label>Description (optional)</Label>
                      <Input
                        data-testid="playlist-description-input"
                        value={newPlaylistDesc}
                        onChange={(e) => setNewPlaylistDesc(e.target.value)}
                      />
                    </div>
                    <Button type="submit" data-testid="create-playlist-submit" className="w-full">Create</Button>
                  </form>
                </DialogContent>
              </Dialog>

              {/* Playlists Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {playlists.map((playlist, index) => (
                  <Card
                    key={playlist.id}
                    data-testid={`playlist-card-${index}`}
                    className="cursor-pointer hover:shadow-xl transition-all duration-300 bg-white/90 backdrop-blur-sm"
                    onClick={() => viewPlaylist(playlist)}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-4 bg-gradient-to-br from-orange-400 to-pink-400 rounded-xl">
                          <List className="h-8 w-8 text-white" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900">{playlist.name}</h3>
                          <p className="text-sm text-gray-600">{playlist.song_ids.length} songs</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {playlists.length === 0 && (
                <div className="text-center py-12">
                  <List className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No playlists yet. Create your first one!</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Playlist Songs Modal */}
      {selectedPlaylist && (
        <Dialog open={!!selectedPlaylist} onOpenChange={() => setSelectedPlaylist(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{selectedPlaylist.name}</DialogTitle>
              <DialogDescription>{selectedPlaylist.description}</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {playlistSongs.map((song) => (
                <div
                  key={song.id}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-sky-100 rounded-lg">
                      <Music className="h-4 w-4 text-sky-600" />
                    </div>
                    <div>
                      <p className="font-medium">{song.title}</p>
                      <p className="text-sm text-gray-600">{song.artist_name}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => playSong(song)}
                    className="bg-sky-500 hover:bg-sky-600"
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {playlistSongs.length === 0 && (
                <p className="text-center text-gray-500 py-8">No songs in this playlist</p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
