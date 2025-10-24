# 🎵 Listener Music Streaming App - Installation Guide

## 📋 Overview

Listener is a full-stack music streaming application with artist uploads, admin approval workflow, and comprehensive music player features.

---

## 🚀 Quick Start (For Development Outside Emergent)

### Prerequisites

- **Node.js** 16+ and **yarn** package manager
- **Python** 3.9+ with pip
- **MongoDB** 4.4+ (local or cloud instance)
- **(Optional)** AWS S3 account for production storage

### 1️⃣ Clone and Setup

```bash
# Clone your repository
git clone <your-repo-url>
cd listener-app

# Install backend dependencies
cd backend
pip install -r requirements.txt

# Install frontend dependencies
cd ../frontend
yarn install
```

### 2️⃣ Environment Configuration

#### Backend Configuration (`/app/backend/.env`)

```env
# MongoDB Configuration
MONGO_URL="mongodb://localhost:27017"
DB_NAME="listener_db"

# CORS Origins (comma-separated for multiple origins)
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"

# JWT Secret Key (CHANGE THIS IN PRODUCTION!)
JWT_SECRET_KEY="your-super-secret-jwt-key-here-change-this"

# AWS S3 Configuration (Optional - uses placeholder URLs if not set)
AWS_ACCESS_KEY_ID=""
AWS_SECRET_ACCESS_KEY=""
AWS_BUCKET_NAME="listener-music-storage"
AWS_REGION="us-east-1"
```

#### Frontend Configuration (`/app/frontend/.env`)

```env
# Backend API URL
REACT_APP_BACKEND_URL=http://localhost:8001

# WebSocket Configuration (if using hot reload)
WDS_SOCKET_PORT=3000
```

### 3️⃣ AWS S3 Setup (Optional but Recommended for Production)

If you want to use AWS S3 for audio file storage:

1. **Create an S3 Bucket:**
   - Go to [AWS S3 Console](https://s3.console.aws.amazon.com/)
   - Click "Create bucket"
   - Name: `listener-music-storage` (or your preferred name)
   - Region: Choose your preferred region
   - Uncheck "Block all public access" (if you want public audio streaming)
   - Enable versioning (optional)

2. **Configure CORS for S3 Bucket:**
   ```json
   [
     {
       "AllowedHeaders": ["*"],
       "AllowedMethods": ["GET", "PUT", "POST"],
       "AllowedOrigins": ["*"],
       "ExposeHeaders": []
     }
   ]
   ```

3. **Create IAM User with S3 Access:**
   - Go to [IAM Console](https://console.aws.amazon.com/iam/)
   - Create new user with programmatic access
   - Attach policy: `AmazonS3FullAccess` (or create custom policy)
   - Save the Access Key ID and Secret Access Key

4. **Update backend/.env with your credentials:**
   ```env
   AWS_ACCESS_KEY_ID="your-access-key-id"
   AWS_SECRET_ACCESS_KEY="your-secret-access-key"
   AWS_BUCKET_NAME="listener-music-storage"
   AWS_REGION="us-east-1"
   ```

**Note:** If S3 credentials are not provided, the app will use placeholder URLs for development.

### 4️⃣ Database Setup

#### Option A: Local MongoDB

```bash
# Install MongoDB (macOS with Homebrew)
brew tap mongodb/brew
brew install mongodb-community

# Start MongoDB service
brew services start mongodb-community

# MongoDB will be available at mongodb://localhost:27017
```

#### Option B: MongoDB Atlas (Cloud)

1. Create account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free cluster
3. Get connection string and update `MONGO_URL` in backend/.env
   ```env
   MONGO_URL="mongodb+srv://username:password@cluster.mongodb.net/"
   ```

### 5️⃣ Running the Application

#### Start Backend Server

```bash
cd backend
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

Backend will be available at: `http://localhost:8001`

#### Start Frontend Server

```bash
cd frontend
yarn start
```

Frontend will be available at: `http://localhost:3000`

---

## 🎯 Features Overview

### 👤 User Roles

1. **Regular User**
   - Browse and search songs
   - Create and manage playlists
   - Play music with full player controls
   - Track listening history

2. **Artist**
   - All user features
   - Upload songs with audio files and cover images
   - View upload status (pending/approved/rejected)
   - Track song play counts and statistics

3. **Admin**
   - Review pending song uploads
   - Approve or reject songs with reasons
   - Monitor platform activity

### 🎵 Core Features

- **JWT Authentication:** Secure login/registration with role-based access
- **Music Upload:** Artists can upload MP3/audio files with cover images
- **Admin Approval:** Songs require admin approval before going live
- **Music Player:** Play/pause, seek, volume control, queue management
- **Playlists:** Create, manage, and organize songs
- **Search & Filter:** Browse by genre, search songs and artists
- **Play Tracking:** Automatic play count increment
- **Responsive Design:** Beautiful ocean blue theme with animations

---

## 🗄️ Database Collections

The app uses the following MongoDB collections:

### `users`
```javascript
{
  id: String,
  email: String,
  password: String (hashed),
  full_name: String,
  role: String, // "user", "artist", "admin"
  plan: String, // "free", "basic", "premium"
  created_at: String (ISO date)
}
```

### `songs`
```javascript
{
  id: String,
  title: String,
  artist_id: String,
  artist_name: String,
  album: String?,
  genre: String?,
  duration: Number?,
  file_url: String,
  cover_image_url: String?,
  status: String, // "pending", "approved", "rejected"
  upload_date: String (ISO date),
  approval_date: String?,
  play_count: Number,
  rejection_reason: String?
}
```

### `playlists`
```javascript
{
  id: String,
  user_id: String,
  name: String,
  description: String?,
  song_ids: [String],
  cover_image: String?,
  created_at: String (ISO date),
  updated_at: String (ISO date)
}
```

### `play_history`
```javascript
{
  id: String,
  user_id: String,
  song_id: String,
  played_at: String (ISO date),
  completed: Boolean
}
```

---

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (requires auth)

### Songs
- `GET /api/songs` - Get all approved songs
- `GET /api/songs/{id}` - Get single song
- `POST /api/songs/upload` - Upload new song (artist only)
- `GET /api/songs/my-uploads/list` - Get artist's uploads
- `POST /api/songs/{id}/play` - Increment play count

### Admin
- `GET /api/admin/pending-songs` - Get pending songs (admin only)
- `PUT /api/admin/songs/{id}/approve` - Approve/reject song (admin only)

### Playlists
- `GET /api/playlists` - Get user's playlists
- `POST /api/playlists` - Create playlist
- `PUT /api/playlists/{id}` - Update playlist
- `DELETE /api/playlists/{id}` - Delete playlist
- `POST /api/playlists/{id}/songs/{song_id}` - Add song to playlist
- `DELETE /api/playlists/{id}/songs/{song_id}` - Remove song from playlist
- `GET /api/playlists/{id}/songs` - Get playlist songs

### Stats
- `GET /api/user/history` - Get play history
- `GET /api/user/stats` - Get user statistics
- `GET /api/genres` - Get all genres

---

## 🎨 UI Components

Built with:
- **React** 19.0
- **Tailwind CSS** 3.4
- **Shadcn UI** components
- **Lucide React** icons
- **Sonner** for toast notifications

Design Theme:
- Primary: Ocean Blue (#0EA5E9, #06B6D4)
- Accent: Coral/Orange (#FB923C)
- Fonts: Space Grotesk (headings), Inter (body)

---

## 🧪 Testing

### Create Test Admin User

```bash
# Create an admin account for testing
curl -X POST "http://localhost:8001/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@listener.com",
    "password": "admin123",
    "full_name": "Admin User",
    "role": "admin"
  }'
```

### Test Flow

1. Register as Artist
2. Upload a song
3. Login as Admin
4. Approve the song
5. Login as Regular User
6. Browse and play the song

---

## 📦 Production Deployment

### Important Security Steps

1. **Change JWT Secret:**
   ```env
   JWT_SECRET_KEY="your-production-secret-key-minimum-32-characters"
   ```

2. **Configure CORS:**
   ```env
   CORS_ORIGINS="https://yourdomain.com"
   ```

3. **Set up HTTPS** for both frontend and backend

4. **Configure AWS S3** with proper bucket policies

5. **Use MongoDB Atlas** or managed MongoDB service

6. **Set up monitoring** and logging

### Environment Variables Checklist

- [ ] MongoDB connection string updated
- [ ] JWT secret changed from default
- [ ] CORS origins set to production domain
- [ ] AWS S3 credentials configured (if using)
- [ ] Frontend REACT_APP_BACKEND_URL updated

---

## 🐛 Troubleshooting

### Backend won't start
- Check MongoDB is running: `mongosh` or check MongoDB service
- Verify all dependencies installed: `pip install -r requirements.txt`
- Check .env file exists and has correct values

### Frontend won't start
- Clear node_modules: `rm -rf node_modules && yarn install`
- Check .env file has REACT_APP_BACKEND_URL
- Verify backend is running on correct port

### File uploads not working
- If S3 not configured, files will use placeholder URLs (development only)
- Check AWS credentials are correct
- Verify S3 bucket permissions and CORS configuration

### Songs not appearing after approval
- Check song status in database: should be "approved"
- Verify frontend is fetching from `/api/songs` endpoint
- Check browser console for errors

---

## 📝 Notes

- **Free Trial:** App mentions 6-month free trial - implement payment/subscription logic as needed
- **Audio Streaming:** Currently uses direct file URLs - consider CDN for production
- **Offline Mode:** Not implemented - can be added with service workers
- **File Size Limits:** No limits set - configure in backend as needed
- **Storage Costs:** Monitor S3 usage and set up billing alerts

---

## 🤝 Support

For issues or questions:
1. Check troubleshooting section above
2. Review API documentation
3. Check backend logs for errors
4. Verify all environment variables are set correctly

---

## 📄 License

MIT License - Free to use and modify

---

**Built with ❤️ using FastAPI, React, and MongoDB**
