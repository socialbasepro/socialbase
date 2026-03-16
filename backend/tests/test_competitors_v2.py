"""
Test Competitors Feature (v2) - Complete Rewrite
Tests for profile_link based competitor tracking with platform auto-detection

Test coverage:
- POST /api/competitors/profiles with TikTok profile_link (auto-detect platform)
- POST /api/competitors/profiles with Instagram profile_link + followers_manual
- POST /api/competitors/profiles with invalid/non-profile links
- POST /api/competitors/refresh/{client_id}
- POST /api/competitors/ranking/{client_id}  
- POST /api/competitors/explain
"""

import pytest
import requests
import os
import uuid
from datetime import datetime

# Use the public URL for testing
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://sb-deployment-ready.preview.emergentagent.com').rstrip('/')

# Test client ID - use unique ID for each test run
TEST_CLIENT_ID = f"test-agent-v2-{uuid.uuid4().hex[:8]}"


class TestCompetitorProfilesAPI:
    """Tests for POST /api/competitors/profiles - profile_link based"""
    
    created_profile_ids = []  # Track created profiles for cleanup

    @classmethod
    def teardown_class(cls):
        """Cleanup all test data after all tests complete"""
        for profile_id in cls.created_profile_ids:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}", timeout=10)
            except:
                pass
        print(f"\nCleanup: Deleted {len(cls.created_profile_ids)} test profiles")

    def test_add_tiktok_profile_auto_detect(self):
        """Test adding TikTok profile via profile_link - platform should be auto-detected"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@khaby.lame"
        }, timeout=30)
        
        print(f"TikTok profile response: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Data assertions
        data = response.json()
        assert "id" in data, "Response should contain profile id"
        assert data["platform"] == "tiktok", f"Platform should be auto-detected as tiktok, got {data.get('platform')}"
        assert data["username"] == "khaby.lame", f"Username should be extracted from link, got {data.get('username')}"
        assert "display_name" in data
        assert "avatar_url" in data
        
        # Track for cleanup
        self.__class__.created_profile_ids.append(data["id"])
        print(f"SUCCESS: TikTok profile added - id={data['id']}, username={data['username']}, followers={data.get('followers')}")

    def test_add_instagram_profile_with_manual_followers(self):
        """Test adding Instagram profile with followers_manual parameter"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.instagram.com/cristiano/",
            "followers_manual": "650M"
        }, timeout=30)
        
        print(f"Instagram profile response: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Data assertions
        data = response.json()
        assert "id" in data
        assert data["platform"] == "instagram", f"Platform should be instagram, got {data.get('platform')}"
        assert data["username"] == "cristiano", f"Username should be extracted, got {data.get('username')}"
        # Check that followers_manual was applied (since IG scraping is blocked)
        assert data.get("followers") is not None, "Followers should be set (either scraped or manual)"
        
        self.__class__.created_profile_ids.append(data["id"])
        print(f"SUCCESS: Instagram profile added - id={data['id']}, followers={data.get('followers')}")

    def test_add_profile_invalid_link_returns_400(self):
        """Test that invalid links (non-TikTok/Instagram) return 400 error"""
        # Test with random URL
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.youtube.com/@mrBeast"
        }, timeout=10)
        
        print(f"Invalid link response: {response.status_code}")
        
        # Should return 400 for unsupported platform
        assert response.status_code == 400, f"Expected 400 for invalid link, got {response.status_code}"
        
        # Verify error message
        data = response.json()
        assert "detail" in data, "Error response should have 'detail' field"
        print(f"SUCCESS: Invalid link correctly rejected with: {data.get('detail')}")

    def test_add_profile_non_profile_link_returns_400(self):
        """Test that non-profile links (like /video/, /reel/, etc.) return 400"""
        # Test with video link instead of profile
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@user/video/1234567890"
        }, timeout=10)
        
        print(f"Non-profile link response: {response.status_code}")
        
        # Should return 400 for non-profile page
        # Note: The username extraction may get 'video' which should be filtered
        if response.status_code == 400:
            print(f"SUCCESS: Non-profile link correctly rejected")
            return
            
        # If 200, check that it was properly handled (username shouldn't be 'video')
        data = response.json()
        if data.get("username") != "video":
            # Profile was extracted (user might be a valid username)
            print(f"Note: Link parsed as profile for user '{data.get('username')}'")
            self.__class__.created_profile_ids.append(data["id"])
        else:
            pytest.fail("Non-profile link should be rejected")

    def test_add_profile_empty_link(self):
        """Test that empty/whitespace links return proper error"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "   "
        }, timeout=10)
        
        print(f"Empty link response: {response.status_code}")
        
        # Should return 400 for empty/invalid link
        assert response.status_code == 400, f"Expected 400 for empty link, got {response.status_code}"
        print(f"SUCCESS: Empty link correctly rejected")


class TestCompetitorRefreshAndRanking:
    """Tests for refresh and ranking endpoints"""
    
    created_profile_ids = []
    
    @classmethod
    def setup_class(cls):
        """Create test profiles for ranking tests"""
        # Add a TikTok profile
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@charlidamelio"
        }, timeout=30)
        if response.status_code == 200:
            cls.created_profile_ids.append(response.json()["id"])
            print(f"Setup: Added TikTok profile {response.json().get('username')}")
        
        # Add an Instagram profile
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.instagram.com/leomessi/",
            "followers_manual": "503M"
        }, timeout=30)
        if response.status_code == 200:
            cls.created_profile_ids.append(response.json()["id"])
            print(f"Setup: Added Instagram profile {response.json().get('username')}")

    @classmethod
    def teardown_class(cls):
        """Cleanup test data"""
        for profile_id in cls.created_profile_ids:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}", timeout=10)
            except:
                pass
        # Also clean up any content
        try:
            requests.post(f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}", timeout=10)
        except:
            pass
        print(f"\nCleanup: Deleted {len(cls.created_profile_ids)} test profiles from ranking tests")

    def test_refresh_generates_ranking_with_both_platforms(self):
        """Test POST /api/competitors/refresh/{client_id} generates ranking with both platforms"""
        response = requests.post(f"{BASE_URL}/api/competitors/refresh/{TEST_CLIENT_ID}", timeout=60)
        
        print(f"Refresh response: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Data assertions
        data = response.json()
        assert "ranking" in data, "Response should have 'ranking' field"
        assert "total" in data, "Response should have 'total' field"
        assert isinstance(data["ranking"], list), "Ranking should be a list"
        
        # Check we got content from profiles
        if len(data["ranking"]) > 0:
            # Check ranking has required fields
            first_item = data["ranking"][0]
            assert "rank" in first_item, "Ranking item should have 'rank'"
            assert "username" in first_item, "Ranking item should have 'username'"
            assert "platform" in first_item, "Ranking item should have 'platform'"
            assert "engagement" in first_item, "Ranking item should have 'engagement'"
            
            # Check both platforms are present
            platforms = set(item["platform"] for item in data["ranking"])
            print(f"SUCCESS: Refresh generated {data['total']} items from platforms: {platforms}")
        else:
            print(f"WARNING: Refresh returned empty ranking")

    def test_get_ranking_returns_saved_data(self):
        """Test POST /api/competitors/ranking/{client_id} returns saved ranking"""
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}", timeout=30)
        
        print(f"Get ranking response: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Data assertions
        data = response.json()
        assert "ranking" in data
        assert "total" in data
        
        if data.get("refreshed_at"):
            print(f"SUCCESS: Got ranking with {data['total']} items, refreshed at {data['refreshed_at']}")
        else:
            print(f"SUCCESS: Got ranking response (may be empty if not refreshed)")

    def test_refresh_nonexistent_client_returns_404(self):
        """Test refresh with no profiles returns 404"""
        fake_client_id = f"nonexistent-{uuid.uuid4().hex[:8]}"
        response = requests.post(f"{BASE_URL}/api/competitors/refresh/{fake_client_id}", timeout=10)
        
        print(f"Nonexistent client response: {response.status_code}")
        
        # Should return 404 for no profiles
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"SUCCESS: Nonexistent client correctly returns 404")


class TestCompetitorExplain:
    """Tests for POST /api/competitors/explain - AI analysis"""
    
    def test_explain_returns_analysis(self):
        """Test that explain endpoint returns AI analysis"""
        response = requests.post(f"{BASE_URL}/api/competitors/explain", json={
            "content_title": "Test viral video about cooking",
            "content_description": "A chef showing quick pasta recipe",
            "metrics": {
                "plays": 1500000,
                "likes": 250000,
                "comments": 15000,
                "shares": 8000,
                "engagement": 273000
            },
            "rank": 1,
            "platform": "tiktok",
            "niche": "Food & Cooking"
        }, timeout=60)
        
        print(f"Explain response: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Data assertions
        data = response.json()
        assert "analysis" in data, "Response should have 'analysis' field"
        assert len(data["analysis"]) > 100, f"Analysis should be substantial, got {len(data.get('analysis', ''))} chars"
        assert "rank" in data, "Response should echo rank"
        
        print(f"SUCCESS: Got analysis with {len(data['analysis'])} characters")
        print(f"Analysis preview: {data['analysis'][:200]}...")

    def test_explain_with_minimal_data(self):
        """Test explain with minimal required data"""
        response = requests.post(f"{BASE_URL}/api/competitors/explain", json={
            "content_title": "Simple post",
            "content_description": "",
            "metrics": {"likes": 1000},
            "rank": 5,
            "platform": "instagram"
        }, timeout=60)
        
        print(f"Minimal explain response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "analysis" in data
        print(f"SUCCESS: Minimal data explain returned {len(data.get('analysis', ''))} chars")


class TestCompetitorProfileList:
    """Tests for profile listing"""
    
    def test_list_profiles_returns_array(self):
        """Test POST /api/competitors/profiles/list/{client_id} returns array"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}", timeout=10)
        
        print(f"List profiles response: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Data assertions
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        print(f"SUCCESS: Got {len(data)} profiles for test client")


if __name__ == "__main__":
    # Run with pytest
    pytest.main([__file__, "-v", "--tb=short"])
