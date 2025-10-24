import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Music, LogOut, Upload, BarChart3, Headphones, Clock, CheckCircle, XCircle, Loader } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function ArtistDashboard({ user, logout, playSong, addToQueue }) {
  const [songs, setSongs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  
  // Upload form state
  const [title, setTitle] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [coverImage, setCoverImage] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [songsRes, statsRes] = await Promise.all([
        axios.get(`${API}/songs/my-uploads/list`),
        axios.get(`${API}/user/stats`),
      ]);
      
      setSongs(songsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    
    if (!audioFile) {
      toast.error('Please select an audio file');
      return;
    }
    
    setUploading(true);
    
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('album', album);
      formData.append('genre', genre);
      formData.append('audio_file', audioFile);
      if (coverImage) {
        formData.append('cover_image', coverImage);
      }
      
      await axios.post(`${API}/songs/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      toast.success('Song uploaded! Waiting for admin approval.');
      
      // Reset form
      setTitle('');
      setAlbum('');
      setGenre('');
      setAudioFile(null);
      setCoverImage(null);
      
      // Refresh songs
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-100 text-emerald-700 text-sm font-medium rounded-full">
            <CheckCircle className="h-4 w-4" />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 text-red-700 text-sm font-medium rounded-full">
            <XCircle className="h-4 w-4" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-yellow-100 text-yellow-700 text-sm font-medium rounded-full">
            <Clock className="h-4 w-4" />
            Pending
          </span>
        );
    }
  };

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
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-600 to-cyan-600 bg-clip-text text-transparent">
                  Listener
                </h1>
                <p className="text-xs text-gray-600">Artist Dashboard</p>
              </div>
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
        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card className="bg-gradient-to-br from-sky-500 to-cyan-500 text-white border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-sky-100">Total Uploads</p>
                    <p className="text-3xl font-bold mt-1">{stats.uploads || 0}</p>
                  </div>
                  <Upload className="h-10 w-10 text-sky-200" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-emerald-500 to-teal-500 text-white border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-emerald-100">Approved Songs</p>
                    <p className="text-3xl font-bold mt-1">{stats.approved_songs || 0}</p>
                  </div>
                  <CheckCircle className="h-10 w-10 text-emerald-200" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-orange-500 to-red-500 text-white border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-orange-100">Total Plays</p>
                    <p className="text-3xl font-bold mt-1">{stats.total_song_plays || 0}</p>
                  </div>
                  <BarChart3 className="h-10 w-10 text-orange-200" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-purple-500 to-pink-500 text-white border-0">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-purple-100">Avg. per Song</p>
                    <p className="text-3xl font-bold mt-1">
                      {stats.approved_songs > 0
                        ? Math.round(stats.total_song_plays / stats.approved_songs)
                        : 0}
                    </p>
                  </div>
                  <Music className="h-10 w-10 text-purple-200" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <Tabs defaultValue="uploads" className="w-full">
          <TabsList className="mb-8">
            <TabsTrigger value="uploads" data-testid="uploads-tab" className="flex items-center gap-2">
              <Music className="h-4 w-4" />
              My Uploads
            </TabsTrigger>
            <TabsTrigger value="upload" data-testid="upload-tab" className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              Upload New Song
            </TabsTrigger>
          </TabsList>

          {/* Uploads Tab */}
          <TabsContent value="uploads" data-testid="uploads-content">
            <div className="space-y-4">
              {songs.map((song, index) => (
                <Card key={song.id} data-testid={`song-item-${index}`} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-sky-400 to-cyan-400 rounded-lg flex items-center justify-center">
                          <Music className="h-8 w-8 text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg text-gray-900">{song.title}</h3>
                          <div className="flex items-center gap-3 mt-1">
                            {song.album && <p className="text-sm text-gray-600">{song.album}</p>}
                            {song.genre && (
                              <span className="px-2 py-1 bg-sky-100 text-sky-700 text-xs rounded-full">
                                {song.genre}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-sm text-gray-600">Plays</p>
                          <p className="text-2xl font-bold text-gray-900">{song.play_count}</p>
                        </div>
                        {getStatusBadge(song.status)}
                      </div>
                    </div>
                    {song.status === 'rejected' && song.rejection_reason && (
                      <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-sm text-red-700"><strong>Rejection reason:</strong> {song.rejection_reason}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
              
              {songs.length === 0 && (
                <div className="text-center py-12">
                  <Music className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No uploads yet. Start by uploading your first song!</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Upload Tab */}
          <TabsContent value="upload" data-testid="upload-content">
            <Card className="max-w-2xl mx-auto">
              <CardContent className="p-8">
                <form onSubmit={handleUpload} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="title">Song Title *</Label>
                    <Input
                      id="title"
                      data-testid="title-input"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Enter song title"
                      required
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="album">Album</Label>
                      <Input
                        id="album"
                        data-testid="album-input"
                        value={album}
                        onChange={(e) => setAlbum(e.target.value)}
                        placeholder="Album name"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="genre">Genre</Label>
                      <Input
                        id="genre"
                        data-testid="genre-input"
                        value={genre}
                        onChange={(e) => setGenre(e.target.value)}
                        placeholder="e.g., Pop, Rock, Jazz"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="audio-file">Audio File * (MP3, WAV, etc.)</Label>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-sky-400 transition-colors">
                      <input
                        id="audio-file"
                        data-testid="audio-file-input"
                        type="file"
                        accept="audio/*"
                        onChange={(e) => setAudioFile(e.target.files[0])}
                        className="hidden"
                        required
                      />
                      <label htmlFor="audio-file" className="cursor-pointer">
                        <Upload className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600">
                          {audioFile ? audioFile.name : 'Click to upload audio file'}
                        </p>
                      </label>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="cover-image">Cover Image (optional)</Label>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-sky-400 transition-colors">
                      <input
                        id="cover-image"
                        data-testid="cover-image-input"
                        type="file"
                        accept="image/*"
                        onChange={(e) => setCoverImage(e.target.files[0])}
                        className="hidden"
                      />
                      <label htmlFor="cover-image" className="cursor-pointer">
                        <Music className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600">
                          {coverImage ? coverImage.name : 'Click to upload cover image'}
                        </p>
                      </label>
                    </div>
                  </div>
                  
                  <Button
                    type="submit"
                    data-testid="upload-button"
                    className="w-full bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white font-semibold py-6"
                    disabled={uploading}
                  >
                    {uploading ? (
                      <>
                        <Loader className="h-5 w-5 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-5 w-5 mr-2" />
                        Upload Song
                      </>
                    )}
                  </Button>
                  
                  <p className="text-sm text-gray-500 text-center">
                    Your song will be reviewed by our admin team before going live.
                  </p>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
