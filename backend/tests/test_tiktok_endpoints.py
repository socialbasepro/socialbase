"""
TikTok API Endpoints Tests - Iteration 44
Tests for TikTok integration: user-info, videos, post-video, publish-status, refresh-token
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test account ID from the review request (mock TikTok account)
MOCK_TIKTOK_ACCOUNT_ID = "5ca7db9d-d8a4-4c6b-8230-70c5847f104b"
INVALID_ACCOUNT_ID = "00000000-0000-0000-0000-000000000000"


class TestTikTokUserInfo:
    """Tests for GET /api/tiktok/user-info endpoint"""
    
    def test_user_info_invalid_account_returns_404(self):
        """Test that invalid account_id returns 404"""
        response = requests.get(
            f"{BASE_URL}/api/tiktok/user-info",
            params={"account_id": INVALID_ACCOUNT_ID}
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}: {response.text}"
        data = response.json()
        assert "detail" in data
        assert "non trovato" in data["detail"].lower() or "not found" in data["detail"].lower()
    
    def test_user_info_valid_account_structure(self):
        """Test that valid account returns proper structure (may fail TikTok API due to mock token)"""
        response = requests.get(
            f"{BASE_URL}/api/tiktok/user-info",
            params={"account_id": MOCK_TIKTOK_ACCOUNT_ID}
        )
        # Could be 200 (with error in body), 401 (token expired), or 404 (account not found)
        assert response.status_code in [200, 401, 404], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            # Should have success field and user field
            assert "success" in data or "user" in data, f"Missing expected fields: {data}"
            if "user" in data:
                user = data["user"]
                # Check user structure has expected fields
                expected_fields = ["display_name", "username", "avatar_url", "follower_count"]
                for field in expected_fields:
                    assert field in user or data.get("success") == False, f"Missing field {field}"
    
    def test_user_info_missing_account_id(self):
        """Test that missing account_id returns error"""
        response = requests.get(f"{BASE_URL}/api/tiktok/user-info")
        # Should return 422 (validation error) or 400
        assert response.status_code in [400, 422], f"Expected 400/422, got {response.status_code}"


class TestTikTokVideos:
    """Tests for POST /api/tiktok/videos endpoint"""
    
    def test_videos_invalid_account_returns_404(self):
        """Test that invalid account_id returns 404"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/videos",
            json={"account_id": INVALID_ACCOUNT_ID}
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}: {response.text}"
    
    def test_videos_valid_account_structure(self):
        """Test that valid account returns proper structure (may fail TikTok API due to mock token)"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/videos",
            json={"account_id": MOCK_TIKTOK_ACCOUNT_ID, "max_count": 5}
        )
        # Could be 200 (with error in body), 401 (token expired), or 404
        assert response.status_code in [200, 401, 404], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            # Should have success field and videos field
            assert "success" in data, f"Missing 'success' field: {data}"
            assert "videos" in data, f"Missing 'videos' field: {data}"
            # Videos should be a list
            assert isinstance(data["videos"], list), f"'videos' should be a list: {data}"
    
    def test_videos_missing_account_id(self):
        """Test that missing account_id returns error"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/videos",
            json={}
        )
        # Should return 404 (empty account_id) or 422
        assert response.status_code in [400, 404, 422], f"Expected error, got {response.status_code}"


class TestTikTokPostVideo:
    """Tests for POST /api/tiktok/post-video endpoint (multipart upload)"""
    
    def test_post_video_missing_video_file(self):
        """Test that missing video file returns 400"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/post-video",
            data={"account_id": MOCK_TIKTOK_ACCOUNT_ID, "title": "Test"}
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}: {response.text}"
        data = response.json()
        assert "detail" in data
        assert "video" in data["detail"].lower() or "mancante" in data["detail"].lower()
    
    def test_post_video_missing_account_id(self):
        """Test that missing account_id returns 400"""
        # Create a minimal fake video file
        files = {"video": ("test.mp4", b"fake video content", "video/mp4")}
        response = requests.post(
            f"{BASE_URL}/api/tiktok/post-video",
            files=files,
            data={"title": "Test"}
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}: {response.text}"
        data = response.json()
        assert "detail" in data
        assert "account_id" in data["detail"].lower() or "mancante" in data["detail"].lower()
    
    def test_post_video_invalid_account(self):
        """Test that invalid account_id returns 404"""
        files = {"video": ("test.mp4", b"fake video content", "video/mp4")}
        response = requests.post(
            f"{BASE_URL}/api/tiktok/post-video",
            files=files,
            data={"account_id": INVALID_ACCOUNT_ID, "title": "Test"}
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}: {response.text}"


class TestTikTokPublishStatus:
    """Tests for GET /api/tiktok/publish-status endpoint"""
    
    def test_publish_status_invalid_account(self):
        """Test that invalid account_id returns 404"""
        response = requests.get(
            f"{BASE_URL}/api/tiktok/publish-status",
            params={"account_id": INVALID_ACCOUNT_ID, "publish_id": "test123"}
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}: {response.text}"
    
    def test_publish_status_valid_account_structure(self):
        """Test that valid account returns proper structure (may fail TikTok API due to mock token)"""
        response = requests.get(
            f"{BASE_URL}/api/tiktok/publish-status",
            params={"account_id": MOCK_TIKTOK_ACCOUNT_ID, "publish_id": "test_publish_123"}
        )
        # Could be 200 (with error in body), 401 (token expired), or 404
        assert response.status_code in [200, 401, 404], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            # Should have success and status fields
            assert "success" in data, f"Missing 'success' field: {data}"
            assert "status" in data, f"Missing 'status' field: {data}"
    
    def test_publish_status_missing_params(self):
        """Test that missing params returns error"""
        response = requests.get(f"{BASE_URL}/api/tiktok/publish-status")
        assert response.status_code == 422, f"Expected 422, got {response.status_code}"


class TestTikTokRefreshToken:
    """Tests for POST /api/tiktok/refresh-token endpoint"""
    
    def test_refresh_token_invalid_account(self):
        """Test that invalid account_id returns 404"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/refresh-token",
            json={"account_id": INVALID_ACCOUNT_ID}
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}: {response.text}"
    
    def test_refresh_token_valid_account_structure(self):
        """Test that valid account returns proper structure (may fail due to mock token)"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/refresh-token",
            json={"account_id": MOCK_TIKTOK_ACCOUNT_ID}
        )
        # Could be 200 (success or error in body), 401, or 404
        assert response.status_code in [200, 401, 404], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            # Should have success field
            assert "success" in data, f"Missing 'success' field: {data}"
            # If success is False, should have error field
            if not data.get("success"):
                assert "error" in data, f"Missing 'error' field when success=False: {data}"
    
    def test_refresh_token_missing_account_id(self):
        """Test that missing account_id returns error"""
        response = requests.post(
            f"{BASE_URL}/api/tiktok/refresh-token",
            json={}
        )
        # Should return 404 (empty account_id) or 422
        assert response.status_code in [400, 404, 422], f"Expected error, got {response.status_code}"


class TestHealthCheck:
    """Basic health check to ensure API is running"""
    
    def test_api_health(self):
        """Test that API is responding"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200, f"API health check failed: {response.status_code}"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
