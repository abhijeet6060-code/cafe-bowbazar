import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Play, Pause, SkipForward, Volume2, VolumeX, Music, List, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export default function Player({ song, isPlaying, setIsPlaying, onNext, queue, setQueue }) {
  const audioRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [showQueue, setShowQueue] = useState(false);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume / 100;
    }
  }, [volume]);

  useEffect(() => {
    if (isPlaying && audioRef.current) {
      audioRef.current.play().catch(err => console.error('Play error:', err));
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current && song) {
      audioRef.current.load();
      if (isPlaying) {
        audioRef.current.play().catch(err => console.error('Play error:', err));
      }
    }
  }, [song]);

  const togglePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleSeek = (value) => {
    const time = value[0];
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleVolumeChange = (value) => {
    setVolume(value[0]);
    if (audioRef.current) {
      audioRef.current.volume = value[0] / 100;
    }
    if (value[0] > 0) {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      if (isMuted) {
        audioRef.current.volume = volume / 100;
        setIsMuted(false);
      } else {
        audioRef.current.volume = 0;
        setIsMuted(true);
      }
    }
  };

  const handleEnded = () => {
    if (queue.length > 0) {
      onNext();
    } else {
      setIsPlaying(false);
    }
  };

  const removeFromQueue = (index) => {
    const newQueue = [...queue];
    newQueue.splice(index, 1);
    setQueue(newQueue);
  };

  const formatTime = (time) => {
    if (!time || isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!song) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-gray-200 z-50" data-testid="music-player">
      <audio
        ref={audioRef}
        data-testid="audio-element"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
      >
        <source src={song.file_url} type="audio/mpeg" />
      </audio>

      {/* Progress Bar */}
      <div className="px-4 pt-2">
        <Slider
          data-testid="progress-slider"
          value={[currentTime]}
          max={duration || 100}
          step={1}
          onValueChange={handleSeek}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-600 mt-1">
          <span data-testid="current-time">{formatTime(currentTime)}</span>
          <span data-testid="duration-time">{formatTime(duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 pb-4 pt-2">
        <div className="flex items-center justify-between">
          {/* Song Info */}
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div className="w-14 h-14 bg-gradient-to-br from-sky-400 to-cyan-400 rounded-lg flex items-center justify-center flex-shrink-0">
              {song.cover_image_url ? (
                <img src={song.cover_image_url} alt={song.title} className="w-full h-full object-cover rounded-lg" />
              ) : (
                <Music className="h-7 w-7 text-white" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-gray-900 truncate" data-testid="player-song-title">{song.title}</h3>
              <p className="text-sm text-gray-600 truncate" data-testid="player-artist-name">{song.artist_name}</p>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center gap-4 px-8">
            <Button
              data-testid="play-pause-button"
              onClick={togglePlayPause}
              size="lg"
              className="w-12 h-12 rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white"
            >
              {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
            </Button>
            <Button
              data-testid="next-button"
              onClick={onNext}
              disabled={queue.length === 0}
              variant="outline"
              size="icon"
              className="rounded-full"
            >
              <SkipForward className="h-5 w-5" />
            </Button>
          </div>

          {/* Volume & Queue */}
          <div className="flex items-center gap-4 flex-1 justify-end">
            <div className="flex items-center gap-2">
              <Button
                data-testid="mute-button"
                onClick={toggleMute}
                variant="ghost"
                size="icon"
                className="rounded-full"
              >
                {isMuted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </Button>
              <Slider
                data-testid="volume-slider"
                value={[isMuted ? 0 : volume]}
                max={100}
                step={1}
                onValueChange={handleVolumeChange}
                className="w-24"
              />
            </div>
            
            <Dialog open={showQueue} onOpenChange={setShowQueue}>
              <DialogTrigger asChild>
                <Button
                  data-testid="queue-button"
                  variant="outline"
                  size="icon"
                  className="rounded-full relative"
                >
                  <List className="h-5 w-5" />
                  {queue.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-sky-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {queue.length}
                    </span>
                  )}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Queue ({queue.length} songs)</DialogTitle>
                </DialogHeader>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {queue.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">Queue is empty</p>
                  ) : (
                    queue.map((queueSong, index) => (
                      <div
                        key={`${queueSong.id}-${index}`}
                        data-testid={`queue-item-${index}`}
                        className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-10 h-10 bg-gradient-to-br from-sky-400 to-cyan-400 rounded flex items-center justify-center flex-shrink-0">
                            <Music className="h-5 w-5 text-white" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm truncate">{queueSong.title}</p>
                            <p className="text-xs text-gray-600 truncate">{queueSong.artist_name}</p>
                          </div>
                        </div>
                        <Button
                          data-testid={`remove-queue-${index}`}
                          onClick={() => removeFromQueue(index)}
                          variant="ghost"
                          size="icon"
                          className="flex-shrink-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Animated Wave Effect (when playing) */}
      {isPlaying && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-500 to-sky-500 animate-pulse"></div>
      )}
    </div>
  );
}
