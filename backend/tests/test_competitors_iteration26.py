"""
Iteration 26: Test Competitors Split Pages (TikTok/Instagram) and Builder Integration
Tests:
- Competitors profiles list API returns profiles
- Profiles are correctly filtered by platform
- Refresh profile endpoint works
- Ranking endpoint returns content data
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
TEST_CLIENT_ID = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"

class TestCompetitorsProfilesAPI:
    """Test Competitors profiles list endpoint"""
    
    def test_profiles_list_returns_data(self):
        """POST /api/competitors/profiles/list/{client_id} returns profiles"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} profiles")
        
    def test_profiles_contain_tiktok(self):
        """Verify TikTok profiles exist in the data"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        
        data = response.json()
        tiktok_profiles = [p for p in data if p.get("platform") == "tiktok"]
        assert len(tiktok_profiles) >= 1, "Should have at least 1 TikTok profile"
        
        # Verify TikTok profile structure
        for profile in tiktok_profiles:
            assert "id" in profile
            assert "username" in profile
            assert profile["platform"] == "tiktok"
            print(f"TikTok profile: @{profile['username']}")
            
    def test_profiles_contain_instagram(self):
        """Verify Instagram profiles exist in the data"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        
        data = response.json()
        instagram_profiles = [p for p in data if p.get("platform") == "instagram"]
        assert len(instagram_profiles) >= 1, "Should have at least 1 Instagram profile"
        
        # Verify Instagram profile structure
        for profile in instagram_profiles:
            assert "id" in profile
            assert "username" in profile
            assert profile["platform"] == "instagram"
            print(f"Instagram profile: @{profile['username']}")


class TestCompetitorsRankingAPI:
    """Test Competitors ranking endpoint"""
    
    def test_ranking_returns_data(self):
        """POST /api/competitors/ranking/{client_id} returns ranking data"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "ranking" in data, "Response should contain 'ranking' key"
        assert isinstance(data["ranking"], list), "Ranking should be a list"
        print(f"Found {len(data['ranking'])} content items in ranking")
        
    def test_ranking_content_has_required_fields(self):
        """Verify ranking content items have required fields for Builder"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        
        data = response.json()
        if len(data["ranking"]) > 0:
            item = data["ranking"][0]
            # Required fields for CompetitorVideoNode
            assert "url" in item, "Content should have 'url'"
            assert "username" in item, "Content should have 'username'"
            assert "platform" in item, "Content should have 'platform'"
            assert "likes" in item, "Content should have 'likes'"
            assert "plays" in item, "Content should have 'plays'"
            assert "cover_url" in item, "Content should have 'cover_url'"
            print(f"Content item has all required fields: url, username, platform, likes, plays, cover_url")


class TestRefreshProfileAPI:
    """Test single profile refresh endpoint"""
    
    def test_refresh_profile_endpoint_exists(self):
        """POST /api/competitors/refresh-profile/{profile_id} endpoint exists"""
        # First get a profile ID
        profiles_response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert profiles_response.status_code == 200
        
        profiles = profiles_response.json()
        if len(profiles) > 0:
            profile_id = profiles[0]["id"]
            
            # Test refresh endpoint
            response = requests.post(
                f"{BASE_URL}/api/competitors/refresh-profile/{profile_id}",
                json={},
                headers={"Content-Type": "application/json"}
            )
            # Should return 200 (success) or 429 (rate limited) - both are valid
            assert response.status_code in [200, 429], f"Expected 200 or 429, got {response.status_code}"
            
            if response.status_code == 200:
                data = response.json()
                assert "content" in data, "Response should contain 'content'"
                assert "total" in data, "Response should contain 'total'"
                print(f"Refresh returned {data['total']} content items")
            else:
                print("Refresh endpoint rate limited (expected behavior)")


class TestCompetitorsSettingsAPI:
    """Test Competitors settings endpoints"""
    
    def test_settings_get(self):
        """POST /api/competitors/settings/get/{client_id} returns settings"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/settings/get/{TEST_CLIENT_ID}",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "auto_update_enabled" in data
        assert "email_enabled" in data
        assert "email_time" in data
        assert "inapp_enabled" in data
        print(f"Settings: auto_update={data['auto_update_enabled']}, email={data['email_enabled']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
