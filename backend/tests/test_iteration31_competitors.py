"""
Iteration 31: Test Competitors page restructure with 3 tabs (TikTok, Instagram, Analisi Video)
Tests:
- Video analysis CRUD endpoints
- Competitor profiles endpoints
- Competitor ranking endpoints
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAPIRoot:
    """Basic API health check"""
    
    def test_api_root_accessible(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✓ API root accessible: {data}")


class TestVideoAnalysisCRUD:
    """Test video analysis CRUD endpoints"""
    
    TEST_CLIENT_ID = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
    
    def test_get_video_analyses_list(self):
        """GET /api/video/analyses/{client_id} - List saved analyses"""
        response = requests.get(f"{BASE_URL}/api/video/analyses/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "analyses" in data
        assert isinstance(data["analyses"], list)
        print(f"✓ GET analyses list: {len(data['analyses'])} analyses found")
        return data["analyses"]
    
    def test_delete_nonexistent_analysis(self):
        """DELETE /api/video/analyses/{id} - Returns 404 for non-existent"""
        response = requests.delete(f"{BASE_URL}/api/video/analyses/nonexistent-id-12345")
        assert response.status_code == 404
        print("✓ DELETE non-existent analysis returns 404")
    
    def test_update_nonexistent_analysis(self):
        """PUT /api/video/analyses/{id} - Returns 404 for non-existent"""
        response = requests.put(
            f"{BASE_URL}/api/video/analyses/nonexistent-id-12345",
            json={"title": "New Title"}
        )
        assert response.status_code == 404
        print("✓ PUT non-existent analysis returns 404")
    
    def test_update_analysis_missing_title(self):
        """PUT /api/video/analyses/{id} - Returns 400 for missing title"""
        response = requests.put(
            f"{BASE_URL}/api/video/analyses/some-id",
            json={}
        )
        # Should return 400 for missing title, or 404 if ID not found
        assert response.status_code in [400, 404]
        print(f"✓ PUT with missing title returns {response.status_code}")
    
    def test_analyze_video_empty_url(self):
        """POST /api/video/analyze - Returns 400 for empty URL"""
        response = requests.post(
            f"{BASE_URL}/api/video/analyze",
            json={"video_url": "", "platform": "tiktok", "client_id": self.TEST_CLIENT_ID}
        )
        assert response.status_code == 400
        print("✓ POST analyze with empty URL returns 400")


class TestCompetitorProfiles:
    """Test competitor profile endpoints"""
    
    TEST_CLIENT_ID = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
    
    def test_list_competitor_profiles(self):
        """POST /api/competitors/profiles/list/{client_id} - List profiles"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ List competitor profiles: {len(data)} profiles found")
        
        # Verify profile structure
        if len(data) > 0:
            profile = data[0]
            assert "id" in profile
            assert "username" in profile
            assert "platform" in profile
            print(f"  First profile: @{profile['username']} ({profile['platform']})")
        return data
    
    def test_get_competitor_ranking(self):
        """POST /api/competitors/ranking/{client_id} - Get content ranking"""
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "ranking" in data
        assert isinstance(data["ranking"], list)
        print(f"✓ Get competitor ranking: {len(data['ranking'])} content items")
        return data
    
    def test_get_competitor_settings(self):
        """POST /api/competitors/settings/get/{client_id} - Get settings"""
        response = requests.post(f"{BASE_URL}/api/competitors/settings/get/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200
        data = response.json()
        # Settings should have auto_update_enabled, email_enabled, etc.
        print(f"✓ Get competitor settings: {data}")
        return data
    
    def test_add_invalid_profile_link(self):
        """POST /api/competitors/profiles - Returns 400 for invalid link"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={"client_id": self.TEST_CLIENT_ID, "profile_link": "invalid-link"}
        )
        assert response.status_code == 400
        print("✓ Add invalid profile link returns 400")


class TestHTTPMethods:
    """Test that HTTP methods are properly supported"""
    
    def test_get_method_supported(self):
        """GET method should work for analyses endpoint"""
        response = requests.get(f"{BASE_URL}/api/video/analyses/test-client-id")
        # Should return 200 with empty list, not 405
        assert response.status_code == 200
        print("✓ GET method supported")
    
    def test_put_method_supported(self):
        """PUT method should work (returns 404 for non-existent, not 405)"""
        response = requests.put(
            f"{BASE_URL}/api/video/analyses/nonexistent",
            json={"title": "Test"}
        )
        assert response.status_code in [400, 404]  # Not 405
        print(f"✓ PUT method supported (returns {response.status_code})")
    
    def test_delete_method_supported(self):
        """DELETE method should work (returns 404 for non-existent, not 405)"""
        response = requests.delete(f"{BASE_URL}/api/video/analyses/nonexistent")
        assert response.status_code == 404  # Not 405
        print("✓ DELETE method supported")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
