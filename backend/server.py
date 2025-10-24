from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import boto3
from botocore.exceptions import ClientError

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"

# AWS S3 Configuration (will be configured by user)
AWS_ACCESS_KEY = os.environ.get('AWS_ACCESS_KEY_ID', '')
AWS_SECRET_KEY = os.environ.get('AWS_SECRET_ACCESS_KEY', '')
AWS_BUCKET_NAME = os.environ.get('AWS_BUCKET_NAME', 'listener-music-storage')
AWS_REGION = os.environ.get('AWS_REGION', 'us-east-1')

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ==================== Models ====================

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    full_name: str
    role: str = "user"  # user, artist, admin
    plan: str = "free"  # free, basic, premium
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "user"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User

class Song(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    artist_id: str
    artist_name: str
    album: Optional[str] = None
    genre: Optional[str] = None
    duration: Optional[int] = None  # in seconds
    file_url: str
    cover_image_url: Optional[str] = None
    status: str = "pending"  # pending, approved, rejected
    upload_date: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    approval_date: Optional[str] = None
    play_count: int = 0
    rejection_reason: Optional[str] = None

class SongApproval(BaseModel):
    status: str  # approved or rejected
    rejection_reason: Optional[str] = None

class Playlist(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    description: Optional[str] = None
    song_ids: List[str] = []
    cover_image: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class PlaylistCreate(BaseModel):
    name: str
    description: Optional[str] = None

class PlayHistory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    song_id: str
    played_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    completed: bool = False

# ==================== Helper Functions ====================

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_admin_user(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

async def get_artist_user(current_user: User = Depends(get_current_user)):
    if current_user.role not in ["artist", "admin"]:
        raise HTTPException(status_code=403, detail="Artist access required")
    return current_user

def upload_to_s3(file_content: bytes, file_name: str, content_type: str) -> str:
    """Upload file to S3 and return URL. Returns placeholder if S3 not configured."""
    if not AWS_ACCESS_KEY or not AWS_SECRET_KEY:
        # Return placeholder URL when S3 is not configured
        return f"https://placeholder-storage.listener.com/{file_name}"
    
    try:
        s3_client = boto3.client(
            's3',
            aws_access_key_id=AWS_ACCESS_KEY,
            aws_secret_access_key=AWS_SECRET_KEY,
            region_name=AWS_REGION
        )
        
        s3_client.put_object(
            Bucket=AWS_BUCKET_NAME,
            Key=file_name,
            Body=file_content,
            ContentType=content_type
        )
        
        file_url = f"https://{AWS_BUCKET_NAME}.s3.{AWS_REGION}.amazonaws.com/{file_name}"
        return file_url
    except ClientError as e:
        logging.error(f"S3 upload error: {e}")
        return f"https://placeholder-storage.listener.com/{file_name}"

# ==================== Auth Routes ====================

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    hashed_password = pwd_context.hash(user_data.password)
    
    # Create user
    user_dict = user_data.model_dump(exclude={"password"})
    user_obj = User(**user_dict)
    doc = user_obj.model_dump()
    doc['password'] = hashed_password
    
    await db.users.insert_one(doc)
    
    # Create token
    access_token = create_access_token(data={"sub": user_obj.id})
    
    return Token(access_token=access_token, user=user_obj)

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    # Find user
    user_doc = await db.users.find_one({"email": credentials.email})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Verify password
    if not pwd_context.verify(credentials.password, user_doc['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user_doc.pop('password')
    user_obj = User(**user_doc)
    
    # Create token
    access_token = create_access_token(data={"sub": user_obj.id})
    
    return Token(access_token=access_token, user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# ==================== Song Routes ====================

@api_router.post("/songs/upload")
async def upload_song(
    title: str = Form(...),
    album: Optional[str] = Form(None),
    genre: Optional[str] = Form(None),
    duration: Optional[int] = Form(None),
    audio_file: UploadFile = File(...),
    cover_image: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_artist_user)
):
    # Upload audio file
    audio_content = await audio_file.read()
    audio_filename = f"songs/{uuid.uuid4()}_{audio_file.filename}"
    file_url = upload_to_s3(audio_content, audio_filename, audio_file.content_type)
    
    # Upload cover image if provided
    cover_url = None
    if cover_image:
        cover_content = await cover_image.read()
        cover_filename = f"covers/{uuid.uuid4()}_{cover_image.filename}"
        cover_url = upload_to_s3(cover_content, cover_filename, cover_image.content_type)
    
    # Create song document
    song_obj = Song(
        title=title,
        artist_id=current_user.id,
        artist_name=current_user.full_name,
        album=album,
        genre=genre,
        duration=duration,
        file_url=file_url,
        cover_image_url=cover_url
    )
    
    doc = song_obj.model_dump()
    await db.songs.insert_one(doc)
    
    return {"message": "Song uploaded successfully", "song_id": song_obj.id, "status": "pending"}

@api_router.get("/songs", response_model=List[Song])
async def get_songs(genre: Optional[str] = None):
    query = {"status": "approved"}
    if genre:
        query["genre"] = genre
    
    songs = await db.songs.find(query, {"_id": 0}).sort("upload_date", -1).to_list(1000)
    return songs

@api_router.get("/songs/{song_id}", response_model=Song)
async def get_song(song_id: str):
    song = await db.songs.find_one({"id": song_id}, {"_id": 0})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    return song

@api_router.get("/songs/my-uploads/list", response_model=List[Song])
async def get_my_uploads(current_user: User = Depends(get_artist_user)):
    songs = await db.songs.find({"artist_id": current_user.id}, {"_id": 0}).sort("upload_date", -1).to_list(1000)
    return songs

@api_router.post("/songs/{song_id}/play")
async def increment_play_count(song_id: str, current_user: User = Depends(get_current_user)):
    # Increment play count
    await db.songs.update_one({"id": song_id}, {"$inc": {"play_count": 1}})
    
    # Record play history
    play_history = PlayHistory(user_id=current_user.id, song_id=song_id)
    await db.play_history.insert_one(play_history.model_dump())
    
    return {"message": "Play count updated"}

# ==================== Admin Routes ====================

@api_router.get("/admin/pending-songs", response_model=List[Song])
async def get_pending_songs(admin: User = Depends(get_admin_user)):
    songs = await db.songs.find({"status": "pending"}, {"_id": 0}).sort("upload_date", -1).to_list(1000)
    return songs

@api_router.put("/admin/songs/{song_id}/approve")
async def approve_song(song_id: str, approval: SongApproval, admin: User = Depends(get_admin_user)):
    update_data = {
        "status": approval.status,
        "approval_date": datetime.now(timezone.utc).isoformat()
    }
    
    if approval.status == "rejected" and approval.rejection_reason:
        update_data["rejection_reason"] = approval.rejection_reason
    
    result = await db.songs.update_one({"id": song_id}, {"$set": update_data})
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Song not found")
    
    return {"message": f"Song {approval.status} successfully"}

# ==================== Playlist Routes ====================

@api_router.get("/playlists", response_model=List[Playlist])
async def get_playlists(current_user: User = Depends(get_current_user)):
    playlists = await db.playlists.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    return playlists

@api_router.post("/playlists", response_model=Playlist)
async def create_playlist(playlist_data: PlaylistCreate, current_user: User = Depends(get_current_user)):
    playlist_obj = Playlist(
        user_id=current_user.id,
        name=playlist_data.name,
        description=playlist_data.description
    )
    
    doc = playlist_obj.model_dump()
    await db.playlists.insert_one(doc)
    
    return playlist_obj

@api_router.put("/playlists/{playlist_id}", response_model=Playlist)
async def update_playlist(
    playlist_id: str,
    playlist_data: PlaylistCreate,
    current_user: User = Depends(get_current_user)
):
    playlist = await db.playlists.find_one({"id": playlist_id, "user_id": current_user.id})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    update_data = {
        "name": playlist_data.name,
        "description": playlist_data.description,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.playlists.update_one({"id": playlist_id}, {"$set": update_data})
    
    updated_playlist = await db.playlists.find_one({"id": playlist_id}, {"_id": 0})
    return Playlist(**updated_playlist)

@api_router.delete("/playlists/{playlist_id}")
async def delete_playlist(playlist_id: str, current_user: User = Depends(get_current_user)):
    result = await db.playlists.delete_one({"id": playlist_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Playlist not found")
    return {"message": "Playlist deleted successfully"}

@api_router.post("/playlists/{playlist_id}/songs/{song_id}")
async def add_song_to_playlist(
    playlist_id: str,
    song_id: str,
    current_user: User = Depends(get_current_user)
):
    playlist = await db.playlists.find_one({"id": playlist_id, "user_id": current_user.id})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    # Check if song exists
    song = await db.songs.find_one({"id": song_id, "status": "approved"})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    # Add song to playlist if not already there
    if song_id not in playlist['song_ids']:
        await db.playlists.update_one(
            {"id": playlist_id},
            {
                "$push": {"song_ids": song_id},
                "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
            }
        )
    
    return {"message": "Song added to playlist"}

@api_router.delete("/playlists/{playlist_id}/songs/{song_id}")
async def remove_song_from_playlist(
    playlist_id: str,
    song_id: str,
    current_user: User = Depends(get_current_user)
):
    playlist = await db.playlists.find_one({"id": playlist_id, "user_id": current_user.id})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    await db.playlists.update_one(
        {"id": playlist_id},
        {
            "$pull": {"song_ids": song_id},
            "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
        }
    )
    
    return {"message": "Song removed from playlist"}

@api_router.get("/playlists/{playlist_id}/songs", response_model=List[Song])
async def get_playlist_songs(playlist_id: str, current_user: User = Depends(get_current_user)):
    playlist = await db.playlists.find_one({"id": playlist_id, "user_id": current_user.id})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    song_ids = playlist.get('song_ids', [])
    if not song_ids:
        return []
    
    songs = await db.songs.find({"id": {"$in": song_ids}}, {"_id": 0}).to_list(1000)
    return songs

# ==================== User Stats Routes ====================

@api_router.get("/user/history")
async def get_play_history(current_user: User = Depends(get_current_user)):
    history = await db.play_history.find({"user_id": current_user.id}, {"_id": 0}).sort("played_at", -1).limit(50).to_list(50)
    return history

@api_router.get("/user/stats")
async def get_user_stats(current_user: User = Depends(get_current_user)):
    # Get total play count
    play_count = await db.play_history.count_documents({"user_id": current_user.id})
    
    # Get playlist count
    playlist_count = await db.playlists.count_documents({"user_id": current_user.id})
    
    stats = {
        "total_plays": play_count,
        "total_playlists": playlist_count
    }
    
    # If artist, get upload stats
    if current_user.role in ["artist", "admin"]:
        upload_count = await db.songs.count_documents({"artist_id": current_user.id})
        approved_count = await db.songs.count_documents({"artist_id": current_user.id, "status": "approved"})
        total_plays = await db.songs.aggregate([
            {"$match": {"artist_id": current_user.id}},
            {"$group": {"_id": None, "total": {"$sum": "$play_count"}}}
        ]).to_list(1)
        
        stats["uploads"] = upload_count
        stats["approved_songs"] = approved_count
        stats["total_song_plays"] = total_plays[0]["total"] if total_plays else 0
    
    return stats

@api_router.get("/genres")
async def get_genres():
    genres = await db.songs.distinct("genre", {"status": "approved", "genre": {"$ne": None}})
    return genres

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()