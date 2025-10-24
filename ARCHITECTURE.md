# 🏗️ Listener App - System Architecture

## 📐 Architecture Overview

Listener is a modern three-tier web application built with a React frontend, FastAPI backend, and MongoDB database.

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Layer                           │
│  ┌────────────────────────────────────────────────────┐    │
│  │  React 19 + Tailwind CSS + Shadcn UI              │    │
│  │  • Landing Page                                     │    │
│  │  • User Dashboard                                   │    │
│  │  • Artist Dashboard                                 │    │
│  │  • Admin Dashboard                                  │    │
│  │  • Music Player Component                           │    │
│  └────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                            ↕ HTTP/REST
┌─────────────────────────────────────────────────────────────┐
│                     API Layer (FastAPI)                      │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Authentication & Authorization (JWT)              │    │
│  │  • User registration/login                          │    │
│  │  • Role-based access control                        │    │
│  └────────────────────────────────────────────────────┘    │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Business Logic                                     │    │
│  │  • Song management & approval workflow              │    │
│  │  • Playlist operations                              │    │
│  │  • Play history tracking                            │    │
│  │  • Statistics & analytics                           │    │
│  └────────────────────────────────────────────────────┘    │
│  ┌────────────────────────────────────────────────────┐    │
│  │  File Upload Service (AWS S3 Integration)          │    │
│  │  • Audio file upload                                │    │
│  │  • Cover image upload                               │    │
│  │  • Fallback to placeholder URLs                     │    │
│  └────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                            ↕ Motor (Async)
┌─────────────────────────────────────────────────────────────┐
│                    Data Layer (MongoDB)                      │
│  ┌──────────────┬──────────────┬──────────────────────┐    │
│  │   users      │    songs     │   playlists          │    │
│  │  collection  │  collection  │   collection         │    │
│  └──────────────┴──────────────┴──────────────────────┘    │
│  ┌──────────────────────────────────────────────────┐      │
│  │          play_history collection                  │      │
│  └──────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│              External Services (AWS S3)                      │
│  • Audio file storage                                        │
│  • Cover image storage                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔐 Authentication Flow

```
User Registration/Login
     ↓
Email + Password → FastAPI /auth/register or /auth/login
     ↓
Password hashing (bcrypt) + User validation
     ↓
JWT Token Generation (7 days expiry)
     ↓
Token sent to client + User data
     ↓
Client stores token in localStorage
     ↓
Subsequent requests include token in Authorization header
     ↓
Backend validates JWT → Extracts user_id → Fetches user from DB
     ↓
Request processed based on user role
```

### Security Features
- **Password Hashing:** bcrypt with salt
- **JWT Tokens:** 7-day expiry, HS256 algorithm
- **Role-Based Access:** User, Artist, Admin
- **Protected Routes:** Middleware validates tokens
- **CORS Protection:** Configurable allowed origins

---

## 🎵 Song Upload & Approval Workflow

```
Artist uploads song
     ↓
Frontend: FormData with audio file + cover image + metadata
     ↓
Backend: /api/songs/upload
     ↓
File uploaded to S3 (or placeholder URL if S3 not configured)
     ↓
Song document created in MongoDB with status="pending"
     ↓
Admin views pending songs: /api/admin/pending-songs
     ↓
Admin approves or rejects: /api/admin/songs/{id}/approve
     ↓
If approved: status="approved", song visible to all users
If rejected: status="rejected" + rejection_reason stored
     ↓
Artist can see approval status in dashboard
```

---

## 🗃️ Database Schema Design

### Users Collection
```javascript
{
  _id: ObjectId,                    // MongoDB internal ID
  id: "uuid-v4",                    // Application ID
  email: "user@example.com",        // Unique, indexed
  password: "bcrypt-hashed",        // Never sent to client
  full_name: "John Doe",
  role: "user" | "artist" | "admin", // Role-based access
  plan: "free" | "basic" | "premium", // Future subscription feature
  created_at: "2024-01-15T10:30:00Z" // ISO datetime
}

Indexes:
- email (unique)
- id (unique)
```

### Songs Collection
```javascript
{
  _id: ObjectId,
  id: "uuid-v4",
  title: "Song Title",
  artist_id: "uuid-v4",              // References users.id
  artist_name: "Artist Name",        // Denormalized for performance
  album: "Album Name",               // Optional
  genre: "Pop",                      // Optional, used for filtering
  duration: 180,                     // Seconds, optional
  file_url: "https://s3.../song.mp3", // S3 URL or placeholder
  cover_image_url: "https://s3.../cover.jpg", // Optional
  status: "pending" | "approved" | "rejected",
  upload_date: "2024-01-15T10:30:00Z",
  approval_date: "2024-01-16T14:20:00Z", // When approved/rejected
  play_count: 42,                    // Incremented on each play
  rejection_reason: "Copyright issue" // Only if rejected
}

Indexes:
- id (unique)
- artist_id
- status (for filtering)
- genre (for filtering)
```

### Playlists Collection
```javascript
{
  _id: ObjectId,
  id: "uuid-v4",
  user_id: "uuid-v4",                // References users.id
  name: "My Favorite Songs",
  description: "Best songs ever",    // Optional
  song_ids: ["song-id-1", "song-id-2"], // Array of song IDs
  cover_image: "https://...",        // Optional
  created_at: "2024-01-15T10:30:00Z",
  updated_at: "2024-01-16T14:20:00Z"
}

Indexes:
- id (unique)
- user_id (for fetching user's playlists)
```

### Play History Collection
```javascript
{
  _id: ObjectId,
  id: "uuid-v4",
  user_id: "uuid-v4",
  song_id: "uuid-v4",
  played_at: "2024-01-15T10:30:00Z",
  completed: false                   // Future: track if song fully played
}

Indexes:
- user_id (for user history)
- song_id (for song analytics)
- played_at (for chronological queries)
```

---

## 🎨 Frontend Architecture

### Component Structure

```
src/
├── App.js                  # Main app with routing & auth state
├── App.css                 # Global styles & animations
├── components/
│   ├── Landing.js          # Landing page with auth forms
│   ├── Dashboard.js        # User dashboard (browse/playlists)
│   ├── ArtistDashboard.js  # Artist dashboard (upload/stats)
│   ├── AdminDashboard.js   # Admin dashboard (approvals)
│   ├── Player.js           # Music player component
│   └── ui/                 # Shadcn UI components
│       ├── button.jsx
│       ├── input.jsx
│       ├── card.jsx
│       ├── dialog.jsx
│       ├── tabs.jsx
│       ├── slider.jsx
│       └── ...
└── index.js                # React entry point
```

### State Management

**App-Level State (Props):**
- `user` - Current authenticated user
- `currentSong` - Currently playing song
- `queue` - Song queue array
- `isPlaying` - Player state

**Component-Level State (useState):**
- Each dashboard manages its own data fetching
- Forms manage their own input states
- Player manages playback controls

**No Redux/Context:** Simple prop drilling is sufficient for this MVP

---

## 🔄 API Request Flow

### Example: Playing a Song

```
1. User clicks "Play" button on song card
   Component: Dashboard.js
   Handler: playSong(song)

2. Update App state
   setCurrentSong(song)
   setIsPlaying(true)

3. API call to increment play count
   POST /api/songs/{song.id}/play
   Headers: Authorization: Bearer <token>

4. Backend validates token
   Extract user_id from JWT
   Fetch user from database

5. Backend increments play_count
   db.songs.update_one(
     {"id": song_id},
     {"$inc": {"play_count": 1}}
   )

6. Backend creates play history record
   db.play_history.insert_one({
     user_id, song_id, played_at: now()
   })

7. Player component receives song
   <Player song={currentSong} ... />
   
8. Audio element plays
   <audio src={song.file_url} />
   audioRef.current.play()
```

---

## 📡 Real-time Features (Future Enhancement)

Currently not implemented, but can be added:

1. **WebSocket for Live Updates:**
   - Real-time notification when songs are approved
   - Live play count updates
   - Admin dashboard auto-refresh

2. **Server-Sent Events:**
   - Streaming upload progress
   - Live stats updates

3. **Potential Tech:**
   - FastAPI WebSocket support
   - Socket.io
   - Redis pub/sub

---

## 🚀 Performance Optimizations

### Current Optimizations

1. **Database Indexing:**
   - Indexed fields: email, id, user_id, artist_id, status

2. **Denormalization:**
   - `artist_name` stored in songs (avoid join queries)

3. **Lazy Loading:**
   - Songs fetched only when needed
   - Playlists loaded on tab switch

4. **Caching Opportunities (Not Implemented):**
   - Cache approved songs list
   - Cache genre list
   - Cache user playlists

### Recommended for Production

1. **CDN for Audio Files:**
   - Serve audio through CloudFront or similar CDN
   - Reduce latency for global users

2. **Image Optimization:**
   - Compress cover images before upload
   - Use responsive images

3. **API Response Caching:**
   - Cache GET /api/songs response (5 min TTL)
   - Invalidate on new approvals

4. **Database Connection Pooling:**
   - Motor handles this automatically
   - Monitor connection limits

5. **Rate Limiting:**
   - Prevent API abuse
   - Use FastAPI middleware

---

## 🔧 Configuration Management

### Environment Variables

**Backend (.env):**
```
MONGO_URL       - Database connection
DB_NAME         - Database name
JWT_SECRET_KEY  - Token signing key
CORS_ORIGINS    - Allowed frontend origins
AWS_*           - S3 configuration
```

**Frontend (.env):**
```
REACT_APP_BACKEND_URL - API base URL
```

### Configuration Loading
- `python-dotenv` loads backend config
- `process.env` loads frontend config
- Validation happens at startup

---

## 🧪 Testing Strategy

### Backend Testing (Implemented)
- Unit tests for endpoints
- Authentication flow tests
- Role-based access tests
- File upload tests (with mock S3)

### Frontend Testing (Recommended)
- Component unit tests (Jest + React Testing Library)
- Integration tests (Playwright/Cypress)
- E2E user flows

### Load Testing (Recommended for Production)
- Concurrent user simulation
- File upload stress tests
- Database query performance

---

## 📊 Monitoring & Analytics (Future)

### Metrics to Track
1. **User Metrics:**
   - Daily/monthly active users
   - Registration conversion rate
   - Average session duration

2. **Content Metrics:**
   - Songs uploaded per day
   - Approval/rejection rates
   - Play counts per song/artist

3. **Performance Metrics:**
   - API response times
   - Database query performance
   - File upload success rate

### Tools (Recommendations)
- **Backend:** Prometheus + Grafana
- **Frontend:** Google Analytics, Mixpanel
- **Errors:** Sentry
- **Logs:** ELK Stack or CloudWatch

---

## 🔐 Security Considerations

### Current Implementation
✅ Password hashing with bcrypt
✅ JWT token authentication
✅ Role-based access control
✅ CORS protection
✅ Input validation (Pydantic)

### Recommended Enhancements
- Rate limiting on auth endpoints
- HTTPS enforcement
- XSS protection headers
- CSRF tokens for sensitive operations
- File upload validation (magic bytes)
- Malware scanning for uploads
- SQL/NoSQL injection prevention (handled by Motor)

---

## 📦 Deployment Architecture

### Development
```
localhost:3000 (Frontend)
    ↓
localhost:8001 (Backend)
    ↓
localhost:27017 (MongoDB)
```

### Production (Recommended)
```
CloudFront/CDN → S3 (Frontend Static Files)
                       ↓
                Load Balancer
                   ↓     ↓
              API Server 1  API Server 2
                   ↓     ↓
              MongoDB Atlas (Replica Set)
                       ↓
                   AWS S3 (File Storage)
```

### Scaling Strategy
1. Horizontal scaling: Multiple API instances
2. Database: MongoDB replica set + sharding
3. File storage: CDN + multi-region S3
4. Caching layer: Redis for sessions/data

---

## 🛣️ Future Roadmap

### Phase 1 (MVP) ✅
- User authentication
- Song upload & approval
- Music player
- Playlists

### Phase 2 (Enhancements)
- Subscription plans (free/premium)
- Payment integration (Stripe)
- Advanced search & recommendations
- Social features (follow artists, share playlists)

### Phase 3 (Scale)
- Mobile app (React Native)
- Offline mode
- Live streaming
- Artist analytics dashboard

---

## 📚 Technology Stack Summary

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Frontend | React | 19.0 | UI Framework |
| Frontend | Tailwind CSS | 3.4 | Styling |
| Frontend | Shadcn UI | Latest | Component Library |
| Frontend | Axios | 1.8 | HTTP Client |
| Backend | FastAPI | 0.110 | API Framework |
| Backend | Motor | 3.3 | MongoDB Driver |
| Backend | PyJWT | 2.10 | JWT Tokens |
| Backend | Passlib | 1.7 | Password Hashing |
| Backend | Boto3 | 1.34 | AWS SDK |
| Database | MongoDB | 4.4+ | Document Store |
| Storage | AWS S3 | - | File Storage |

---

**Architecture Version:** 1.0  
**Last Updated:** January 2025  
**Maintained By:** Development Team
