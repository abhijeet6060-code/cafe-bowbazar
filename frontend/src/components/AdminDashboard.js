import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Music, LogOut, CheckCircle, XCircle, Clock, Headphones, Users, FileAudio } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function AdminDashboard({ user, logout }) {
  const [pendingSongs, setPendingSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSong, setSelectedSong] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchPendingSongs();
  }, []);

  const fetchPendingSongs = async () => {
    try {
      const response = await axios.get(`${API}/admin/pending-songs`);
      setPendingSongs(response.data);
    } catch (error) {
      toast.error('Failed to load pending songs');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (songId) => {
    setProcessing(true);
    try {
      await axios.put(`${API}/admin/songs/${songId}/approve`, {
        status: 'approved',
      });
      
      toast.success('Song approved successfully!');
      setPendingSongs(pendingSongs.filter(song => song.id !== songId));
    } catch (error) {
      toast.error('Failed to approve song');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }
    
    setProcessing(true);
    try {
      await axios.put(`${API}/admin/songs/${selectedSong.id}/approve`, {
        status: 'rejected',
        rejection_reason: rejectionReason,
      });
      
      toast.success('Song rejected');
      setPendingSongs(pendingSongs.filter(song => song.id !== selectedSong.id));
      setSelectedSong(null);
      setRejectionReason('');
    } catch (error) {
      toast.error('Failed to reject song');
    } finally {
      setProcessing(false);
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
    <div className="min-h-screen">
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
                <p className="text-xs text-gray-600">Admin Dashboard</p>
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
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gradient-to-br from-yellow-500 to-orange-500 text-white border-0">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-yellow-100">Pending Reviews</p>
                  <p className="text-3xl font-bold mt-1">{pendingSongs.length}</p>
                </div>
                <Clock className="h-10 w-10 text-yellow-200" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-gradient-to-br from-emerald-500 to-teal-500 text-white border-0">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-emerald-100">Active Artists</p>
                  <p className="text-3xl font-bold mt-1">
                    {new Set(pendingSongs.map(s => s.artist_id)).size}
                  </p>
                </div>
                <Users className="h-10 w-10 text-emerald-200" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-gradient-to-br from-sky-500 to-cyan-500 text-white border-0">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-sky-100">Total Submissions</p>
                  <p className="text-3xl font-bold mt-1">{pendingSongs.length}</p>
                </div>
                <FileAudio className="h-10 w-10 text-sky-200" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pending Songs */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">Pending Song Reviews</h2>
          </div>

          {pendingSongs.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <CheckCircle className="h-16 w-16 text-emerald-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">All Caught Up!</h3>
                <p className="text-gray-600">No pending songs to review at the moment.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingSongs.map((song, index) => (
                <Card key={song.id} data-testid={`pending-song-${index}`} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4 flex-1">
                        <div className="w-20 h-20 bg-gradient-to-br from-sky-400 to-cyan-400 rounded-lg flex items-center justify-center flex-shrink-0">
                          {song.cover_image_url ? (
                            <img src={song.cover_image_url} alt={song.title} className="w-full h-full object-cover rounded-lg" />
                          ) : (
                            <Music className="h-10 w-10 text-white" />
                          )}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-xl text-gray-900">{song.title}</h3>
                          <p className="text-gray-600 mt-1">by {song.artist_name}</p>
                          <div className="flex items-center gap-3 mt-2">
                            {song.album && (
                              <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                                {song.album}
                              </span>
                            )}
                            {song.genre && (
                              <span className="px-2 py-1 bg-sky-100 text-sky-700 text-xs rounded-full">
                                {song.genre}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-500 mt-2">
                            Uploaded: {new Date(song.upload_date).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <Button
                          data-testid={`approve-button-${index}`}
                          onClick={() => handleApprove(song.id)}
                          disabled={processing}
                          className="bg-emerald-500 hover:bg-emerald-600 text-white"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Approve
                        </Button>
                        <Button
                          data-testid={`reject-button-${index}`}
                          onClick={() => setSelectedSong(song)}
                          disabled={processing}
                          variant="destructive"
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rejection Dialog */}
      <Dialog open={!!selectedSong} onOpenChange={() => setSelectedSong(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Song</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting "{selectedSong?.title}"
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Rejection Reason</Label>
              <Textarea
                data-testid="rejection-reason-input"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why this song is being rejected..."
                rows={4}
                className="mt-2"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setSelectedSong(null)}>
                Cancel
              </Button>
              <Button
                data-testid="confirm-reject-button"
                onClick={handleReject}
                disabled={processing}
                variant="destructive"
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
