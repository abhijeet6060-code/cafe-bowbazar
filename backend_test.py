import requests
import sys
import json
from datetime import datetime
import os
import tempfile

class ListenerAPITester:
    def __init__(self, base_url="https://sound-hub-99.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tokens = {}  # Store tokens for different users
        self.users = {}   # Store user data
        self.songs = {}   # Store song data
        self.playlists = {}  # Store playlist data
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None, token_type=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        # Add authorization if token_type specified
        if token_type and token_type in self.tokens:
            headers['Authorization'] = f'Bearer {self.tokens[token_type]}'
        
        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if files:
                # Remove Content-Type for multipart/form-data
                headers.pop('Content-Type', None)
                
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, data=data, files=files, headers=headers)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")
                self.failed_tests.append({
                    'test': name,
                    'expected': expected_status,
                    'actual': response.status_code,
                    'response': response.text[:200]
                })
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                'test': name,
                'error': str(e)
            })
            return False, {}

    def test_user_registration(self, role="user"):
        """Test user registration for different roles"""
        timestamp = datetime.now().strftime('%H%M%S')
        user_data = {
            "email": f"test_{role}_{timestamp}@example.com",
            "password": "TestPass123!",
            "full_name": f"Test {role.title()} {timestamp}",
            "role": role
        }
        
        success, response = self.run_test(
            f"Register {role}",
            "POST",
            "auth/register",
            200,
            data=user_data
        )
        
        if success and 'access_token' in response:
            self.tokens[role] = response['access_token']
            self.users[role] = response['user']
            return True
        return False

    def test_user_login(self, role="user"):
        """Test user login"""
        if role not in self.users:
            return False
            
        user = self.users[role]
        login_data = {
            "email": user['email'],
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            f"Login {role}",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'access_token' in response:
            self.tokens[role] = response['access_token']
            return True
        return False

    def test_get_current_user(self, role="user"):
        """Test getting current user info"""
        success, response = self.run_test(
            f"Get current user ({role})",
            "GET",
            "auth/me",
            200,
            token_type=role
        )
        return success

    def test_song_upload(self):
        """Test song upload by artist"""
        # Create a dummy audio file
        with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
            f.write(b'dummy audio content')
            audio_file_path = f.name
        
        try:
            with open(audio_file_path, 'rb') as audio_file:
                files = {
                    'audio_file': ('test_song.mp3', audio_file, 'audio/mpeg')
                }
                data = {
                    'title': 'Test Song',
                    'album': 'Test Album',
                    'genre': 'Pop',
                    'duration': 180
                }
                
                success, response = self.run_test(
                    "Upload song",
                    "POST",
                    "songs/upload",
                    200,
                    data=data,
                    files=files,
                    token_type="artist"
                )
                
                if success and 'song_id' in response:
                    self.songs['uploaded'] = response['song_id']
                    return True
                return False
        finally:
            os.unlink(audio_file_path)

    def test_get_songs(self):
        """Test getting approved songs"""
        success, response = self.run_test(
            "Get songs",
            "GET",
            "songs",
            200
        )
        return success

    def test_get_my_uploads(self):
        """Test getting artist's uploads"""
        success, response = self.run_test(
            "Get my uploads",
            "GET",
            "songs/my-uploads/list",
            200,
            token_type="artist"
        )
        return success

    def test_admin_get_pending_songs(self):
        """Test admin getting pending songs"""
        success, response = self.run_test(
            "Get pending songs (admin)",
            "GET",
            "admin/pending-songs",
            200,
            token_type="admin"
        )
        
        if success and response:
            # Store first pending song for approval test
            if len(response) > 0:
                self.songs['pending'] = response[0]['id']
        return success

    def test_admin_approve_song(self):
        """Test admin approving a song"""
        if 'pending' not in self.songs:
            print("⚠️  No pending song to approve")
            return True
            
        approval_data = {
            "status": "approved"
        }
        
        success, response = self.run_test(
            "Approve song (admin)",
            "PUT",
            f"admin/songs/{self.songs['pending']}/approve",
            200,
            data=approval_data,
            token_type="admin"
        )
        return success

    def test_admin_reject_song(self):
        """Test admin rejecting a song"""
        # First upload another song to reject
        with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
            f.write(b'dummy audio content for rejection')
            audio_file_path = f.name
        
        try:
            with open(audio_file_path, 'rb') as audio_file:
                files = {
                    'audio_file': ('reject_song.mp3', audio_file, 'audio/mpeg')
                }
                data = {
                    'title': 'Song to Reject',
                    'album': 'Test Album',
                    'genre': 'Rock'
                }
                
                upload_success, upload_response = self.run_test(
                    "Upload song for rejection",
                    "POST",
                    "songs/upload",
                    200,
                    data=data,
                    files=files,
                    token_type="artist"
                )
                
                if upload_success and 'song_id' in upload_response:
                    song_id = upload_response['song_id']
                    
                    rejection_data = {
                        "status": "rejected",
                        "rejection_reason": "Audio quality not meeting standards"
                    }
                    
                    success, response = self.run_test(
                        "Reject song (admin)",
                        "PUT",
                        f"admin/songs/{song_id}/approve",
                        200,
                        data=rejection_data,
                        token_type="admin"
                    )
                    return success
                return False
        finally:
            os.unlink(audio_file_path)

    def test_create_playlist(self):
        """Test creating a playlist"""
        playlist_data = {
            "name": "My Test Playlist",
            "description": "A playlist for testing"
        }
        
        success, response = self.run_test(
            "Create playlist",
            "POST",
            "playlists",
            200,
            data=playlist_data,
            token_type="user"
        )
        
        if success and 'id' in response:
            self.playlists['test'] = response['id']
            return True
        return False

    def test_get_playlists(self):
        """Test getting user's playlists"""
        success, response = self.run_test(
            "Get playlists",
            "GET",
            "playlists",
            200,
            token_type="user"
        )
        return success

    def test_add_song_to_playlist(self):
        """Test adding a song to playlist"""
        if 'test' not in self.playlists or 'uploaded' not in self.songs:
            print("⚠️  No playlist or song available for testing")
            return True
            
        success, response = self.run_test(
            "Add song to playlist",
            "POST",
            f"playlists/{self.playlists['test']}/songs/{self.songs['uploaded']}",
            200,
            token_type="user"
        )
        return success

    def test_get_playlist_songs(self):
        """Test getting songs in a playlist"""
        if 'test' not in self.playlists:
            print("⚠️  No playlist available for testing")
            return True
            
        success, response = self.run_test(
            "Get playlist songs",
            "GET",
            f"playlists/{self.playlists['test']}/songs",
            200,
            token_type="user"
        )
        return success

    def test_play_song(self):
        """Test incrementing play count"""
        if 'uploaded' not in self.songs:
            print("⚠️  No song available for play testing")
            return True
            
        success, response = self.run_test(
            "Play song (increment count)",
            "POST",
            f"songs/{self.songs['uploaded']}/play",
            200,
            token_type="user"
        )
        return success

    def test_get_user_stats(self):
        """Test getting user statistics"""
        success, response = self.run_test(
            "Get user stats",
            "GET",
            "user/stats",
            200,
            token_type="user"
        )
        return success

    def test_get_genres(self):
        """Test getting available genres"""
        success, response = self.run_test(
            "Get genres",
            "GET",
            "genres",
            200
        )
        return success

    def test_unauthorized_access(self):
        """Test unauthorized access to protected endpoints"""
        success, response = self.run_test(
            "Unauthorized access to protected endpoint",
            "GET",
            "auth/me",
            401  # Should fail without token
        )
        return success

    def test_admin_only_access(self):
        """Test that non-admin users can't access admin endpoints"""
        success, response = self.run_test(
            "Non-admin access to admin endpoint",
            "GET",
            "admin/pending-songs",
            403,  # Should fail with user token
            token_type="user"
        )
        return success

def main():
    print("🎵 Starting Listener Music Streaming App API Tests")
    print("=" * 60)
    
    tester = ListenerAPITester()
    
    # Test user registration for all roles
    print("\n📝 Testing User Registration & Authentication")
    if not tester.test_user_registration("user"):
        print("❌ User registration failed, stopping tests")
        return 1
    
    if not tester.test_user_registration("artist"):
        print("❌ Artist registration failed, stopping tests")
        return 1
        
    if not tester.test_user_registration("admin"):
        print("❌ Admin registration failed, stopping tests")
        return 1

    # Test login for all users
    print("\n🔐 Testing User Login")
    tester.test_user_login("user")
    tester.test_user_login("artist")
    tester.test_user_login("admin")
    
    # Test getting current user
    print("\n👤 Testing User Profile")
    tester.test_get_current_user("user")
    tester.test_get_current_user("artist")
    tester.test_get_current_user("admin")
    
    # Test song upload and management
    print("\n🎵 Testing Song Management")
    tester.test_song_upload()
    tester.test_get_my_uploads()
    tester.test_get_songs()
    
    # Test admin functionality
    print("\n👑 Testing Admin Functions")
    tester.test_admin_get_pending_songs()
    tester.test_admin_approve_song()
    tester.test_admin_reject_song()
    
    # Test playlist functionality
    print("\n📋 Testing Playlist Management")
    tester.test_create_playlist()
    tester.test_get_playlists()
    tester.test_add_song_to_playlist()
    tester.test_get_playlist_songs()
    
    # Test music player functionality
    print("\n▶️  Testing Music Player")
    tester.test_play_song()
    
    # Test statistics
    print("\n📊 Testing Statistics")
    tester.test_get_user_stats()
    tester.test_get_genres()
    
    # Test security
    print("\n🔒 Testing Security")
    tester.test_unauthorized_access()
    tester.test_admin_only_access()
    
    # Print results
    print("\n" + "=" * 60)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    
    if tester.failed_tests:
        print(f"\n❌ Failed tests ({len(tester.failed_tests)}):")
        for test in tester.failed_tests:
            if 'error' in test:
                print(f"  - {test.get('test', 'Unknown')}: {test['error']}")
            else:
                print(f"  - {test.get('test', 'Unknown')}: Expected {test.get('expected')}, got {test.get('actual')}")
    
    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"\n🎯 Success rate: {success_rate:.1f}%")
    
    return 0 if success_rate >= 80 else 1

if __name__ == "__main__":
    sys.exit(main())