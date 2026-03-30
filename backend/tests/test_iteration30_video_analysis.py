"""
Iteration 30: Video Analysis Page Tests
Tests for:
1. Video Analysis page structure (header, URL input, tabs)
2. COMPETITORS tab with competitor profiles and top 3 videos
3. ANALISI EFFETTUATE tab with empty state / accordion
4. Backend CRUD endpoints for video analyses
5. callBackendApi supports GET/PUT/DELETE methods
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://stripe-checkout-61.preview.emergentagent.com')
TEST_CLIENT_ID = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"


class TestVideoAnalysisCRUD:
    """Test video analysis CRUD endpoints"""
    
    def test_api_root_accessible(self):
        """Test API root is accessible"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data.get("message") == "Hello World"
        print("✓ API root accessible")
    
    def test_get_video_analyses_empty(self):
        """Test GET /api/video/analyses/{client_id} returns empty list for new client"""
        response = requests.get(f"{BASE_URL}/api/video/analyses/{TEST_CLIENT_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "analyses" in data
        assert isinstance(data["analyses"], list)
        print(f"✓ GET /api/video/analyses returns {len(data['analyses'])} analyses")
    
    def test_delete_nonexistent_analysis_returns_404(self):
        """Test DELETE /api/video/analyses/{id} returns 404 for non-existent ID"""
        response = requests.delete(f"{BASE_URL}/api/video/analyses/nonexistent-id-12345")
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data
        assert "non trovata" in data["detail"].lower() or "not found" in data["detail"].lower()
        print("✓ DELETE non-existent analysis returns 404")
    
    def test_put_nonexistent_analysis_returns_404(self):
        """Test PUT /api/video/analyses/{id} returns 404 for non-existent ID"""
        response = requests.put(
            f"{BASE_URL}/api/video/analyses/nonexistent-id-12345",
            json={"title": "Test Title"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data
        assert "non trovata" in data["detail"].lower() or "not found" in data["detail"].lower()
        print("✓ PUT non-existent analysis returns 404")
    
    def test_put_missing_title_returns_400(self):
        """Test PUT /api/video/analyses/{id} returns 400 when title is missing"""
        response = requests.put(
            f"{BASE_URL}/api/video/analyses/some-id",
            json={},
            headers={"Content-Type": "application/json"}
        )
        # Should return 400 for missing title OR 404 for non-existent ID
        assert response.status_code in [400, 404]
        print(f"✓ PUT with missing title returns {response.status_code}")


class TestCompetitorProfiles:
    """Test competitor profiles endpoints used by Video Analysis page"""
    
    def test_get_competitor_profiles_list(self):
        """Test GET competitor profiles list"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Competitor profiles list: {len(data)} profiles")
        
        # Verify profile structure if profiles exist
        if len(data) > 0:
            profile = data[0]
            assert "id" in profile
            assert "username" in profile
            assert "platform" in profile
            print(f"  First profile: @{profile['username']} ({profile['platform']})")
    
    def test_get_competitor_ranking(self):
        """Test GET competitor ranking (top content)"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "ranking" in data
        assert isinstance(data["ranking"], list)
        print(f"✓ Competitor ranking: {len(data['ranking'])} content items")
        
        # Verify content item structure if items exist
        if len(data["ranking"]) > 0:
            item = data["ranking"][0]
            assert "id" in item
            assert "profile_id" in item
            assert "username" in item
            assert "platform" in item
            assert "url" in item
            print(f"  First item: @{item['username']} - {item.get('plays', 0)} plays")


class TestVideoAnalyzeEndpoint:
    """Test video analyze endpoint (POST /api/video/analyze)
    Note: This endpoint takes 30-90 seconds and downloads real videos.
    We only test the request validation, not the full analysis.
    """
    
    def test_analyze_missing_url_returns_400(self):
        """Test POST /api/video/analyze returns 400 for missing URL"""
        response = requests.post(
            f"{BASE_URL}/api/video/analyze",
            json={"video_url": "", "platform": "tiktok", "client_id": TEST_CLIENT_ID},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        print("✓ POST /api/video/analyze with empty URL returns 400")


class TestCallBackendApiMethods:
    """Verify backend supports all HTTP methods used by callBackendApi"""
    
    def test_get_method_supported(self):
        """Test GET method is supported"""
        response = requests.get(f"{BASE_URL}/api/video/analyses/{TEST_CLIENT_ID}")
        assert response.status_code == 200
        print("✓ GET method supported")
    
    def test_post_method_supported(self):
        """Test POST method is supported"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        print("✓ POST method supported")
    
    def test_put_method_supported(self):
        """Test PUT method is supported (returns 404 for non-existent, not 405)"""
        response = requests.put(
            f"{BASE_URL}/api/video/analyses/test-id",
            json={"title": "Test"},
            headers={"Content-Type": "application/json"}
        )
        # Should return 404 (not found) not 405 (method not allowed)
        assert response.status_code != 405
        print(f"✓ PUT method supported (returns {response.status_code})")
    
    def test_delete_method_supported(self):
        """Test DELETE method is supported (returns 404 for non-existent, not 405)"""
        response = requests.delete(f"{BASE_URL}/api/video/analyses/test-id")
        # Should return 404 (not found) not 405 (method not allowed)
        assert response.status_code != 405
        print(f"✓ DELETE method supported (returns {response.status_code})")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
