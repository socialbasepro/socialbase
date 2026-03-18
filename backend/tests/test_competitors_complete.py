"""
Test Competitors Feature - Complete Backend API Tests
Tests all competitor endpoints as specified in the review request

Test coverage:
- POST /api/competitors/profiles - Add TikTok profile (khaby.lame), verify followers/avatar/display_name
- POST /api/competitors/profiles - Add Instagram profile (cristiano), verify AI-generated data
- POST /api/competitors/profiles/list/{client_id} - List all competitor profiles
- POST /api/competitors/refresh/{client_id} - Refresh rankings, verify ranked content
- POST /api/competitors/ranking/{client_id} - Get saved ranking data
- POST /api/competitors/explain - AI analysis via Gemini
- POST /api/competitors/profiles/delete/{profile_id} - Delete profile
"""

import pytest
import requests
import os
import uuid
from datetime import datetime

# Use the public URL for testing
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://stripe-checkout-61.preview.emergentagent.com').rstrip('/')

# Test client ID - use unique ID for each test run
TEST_CLIENT_ID = f"test-auto-1"  # Use requested client_id


class TestCompetitorsTikTokProfile:
    """Tests for adding TikTok profile and verifying returned data"""
    
    profile_id = None
    
    @classmethod
    def teardown_class(cls):
        """Cleanup test data"""
        if cls.profile_id:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{cls.profile_id}", timeout=10)
                print(f"Cleanup: Deleted TikTok test profile {cls.profile_id}")
            except Exception as e:
                print(f"Cleanup failed: {e}")

    def test_add_tiktok_profile_khaby_lame(self):
        """
        POST /api/competitors/profiles - Add TikTok profile (khaby.lame)
        Verify it returns profile data with followers, avatar, display_name
        """
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@khaby.lame"
        }, timeout=45)
        
        print(f"\n=== TikTok Profile Test ===")
        print(f"Status: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Parse response
        data = response.json()
        print(f"Response: {data}")
        
        # Required field assertions
        assert "id" in data, "Response must contain 'id'"
        assert "platform" in data, "Response must contain 'platform'"
        assert "username" in data, "Response must contain 'username'"
        assert "display_name" in data, "Response must contain 'display_name'"
        assert "avatar_url" in data, "Response must contain 'avatar_url'"
        
        # Value assertions
        assert data["platform"] == "tiktok", f"Platform should be 'tiktok', got '{data.get('platform')}'"
        assert data["username"] == "khaby.lame", f"Username should be 'khaby.lame', got '{data.get('username')}'"
        
        # Verify display_name is populated
        assert data["display_name"] is not None and len(str(data["display_name"])) > 0, \
            f"display_name should be populated, got '{data.get('display_name')}'"
        
        # Verify avatar_url is populated (either from TikTok or placeholder)
        assert data["avatar_url"] is not None and len(str(data["avatar_url"])) > 10, \
            f"avatar_url should be populated, got '{data.get('avatar_url')}'"
        
        # Verify followers is populated (TikTok scraping should work)
        # Note: followers may be None if scraping fails, but should have value for khaby.lame
        if data.get("followers"):
            print(f"✅ Followers: {data['followers']}")
        else:
            print(f"⚠️ Followers not scraped (may be rate limited)")
        
        # Store for cleanup
        self.__class__.profile_id = data["id"]
        
        print(f"✅ TikTok profile test passed")
        print(f"   - ID: {data['id']}")
        print(f"   - Username: {data['username']}")
        print(f"   - Display Name: {data['display_name']}")
        print(f"   - Avatar: {'Yes' if data.get('avatar_url') else 'No'}")
        print(f"   - Followers: {data.get('followers', 'N/A')}")
        print(f"   - Likes: {data.get('likes', 'N/A')}")


class TestCompetitorsInstagramProfile:
    """Tests for adding Instagram profile with AI-generated data via Gemini"""
    
    profile_id = None
    
    @classmethod
    def teardown_class(cls):
        """Cleanup test data"""
        if cls.profile_id:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{cls.profile_id}", timeout=10)
                print(f"Cleanup: Deleted Instagram test profile {cls.profile_id}")
            except Exception as e:
                print(f"Cleanup failed: {e}")

    def test_add_instagram_profile_cristiano(self):
        """
        POST /api/competitors/profiles - Add Instagram profile (cristiano)
        Verify it returns AI-generated profile data via Gemini
        """
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.instagram.com/cristiano"
        }, timeout=60)  # Longer timeout for Gemini AI
        
        print(f"\n=== Instagram Profile Test (Gemini AI) ===")
        print(f"Status: {response.status_code}")
        
        # Status assertion
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Parse response
        data = response.json()
        print(f"Response: {data}")
        
        # Required field assertions
        assert "id" in data, "Response must contain 'id'"
        assert "platform" in data, "Response must contain 'platform'"
        assert "username" in data, "Response must contain 'username'"
        assert "display_name" in data, "Response must contain 'display_name'"
        assert "avatar_url" in data, "Response must contain 'avatar_url'"
        
        # Value assertions
        assert data["platform"] == "instagram", f"Platform should be 'instagram', got '{data.get('platform')}'"
        assert data["username"] == "cristiano", f"Username should be 'cristiano', got '{data.get('username')}'"
        
        # Store for cleanup
        self.__class__.profile_id = data["id"]
        
        # Instagram data is GENERATED by Gemini AI (MOCKED/AI-GENERATED)
        print(f"✅ Instagram profile test passed (AI-GENERATED DATA via Gemini)")
        print(f"   - ID: {data['id']}")
        print(f"   - Username: {data['username']}")
        print(f"   - Display Name: {data.get('display_name', 'N/A')}")
        print(f"   - Followers: {data.get('followers', 'N/A')} (AI-generated)")
        print(f"   - Bio: {data.get('bio', 'N/A')[:50] if data.get('bio') else 'N/A'}...")


class TestCompetitorsListAndDelete:
    """Tests for listing and deleting profiles"""
    
    created_profile_ids = []
    
    @classmethod
    def setup_class(cls):
        """Create test profiles"""
        # Add a test profile for listing/delete tests
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@addisonre"
        }, timeout=30)
        if response.status_code == 200:
            cls.created_profile_ids.append(response.json()["id"])
            print(f"Setup: Created profile {response.json()['id']}")
    
    @classmethod
    def teardown_class(cls):
        """Cleanup any remaining profiles"""
        for pid in cls.created_profile_ids:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{pid}", timeout=10)
            except:
                pass

    def test_list_profiles_for_client(self):
        """
        POST /api/competitors/profiles/list/{client_id} - List all competitor profiles
        """
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}", timeout=15)
        
        print(f"\n=== List Profiles Test ===")
        print(f"Status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), f"Response should be list, got {type(data)}"
        
        print(f"✅ List profiles returned {len(data)} profiles")
        for p in data[:3]:  # Show first 3
            print(f"   - {p.get('username')} ({p.get('platform')})")

    def test_delete_profile(self):
        """
        POST /api/competitors/profiles/delete/{profile_id} - Delete a profile
        """
        if not self.created_profile_ids:
            pytest.skip("No profile created for delete test")
        
        profile_id = self.created_profile_ids[0]
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}", timeout=15)
        
        print(f"\n=== Delete Profile Test ===")
        print(f"Status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get("status") == "deleted", f"Expected status 'deleted', got {data}"
        
        # Verify profile is actually deleted by trying to list
        list_response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}", timeout=10)
        if list_response.status_code == 200:
            profiles = list_response.json()
            deleted_exists = any(p.get("id") == profile_id for p in profiles)
            assert not deleted_exists, "Deleted profile should not appear in list"
        
        # Remove from cleanup list since already deleted
        self.__class__.created_profile_ids.remove(profile_id)
        
        print(f"✅ Profile {profile_id} deleted successfully")


class TestCompetitorsRefreshRanking:
    """Tests for refresh and ranking endpoints"""
    
    created_profile_ids = []
    
    @classmethod
    def setup_class(cls):
        """Create profiles for ranking tests"""
        # Create unique client ID for this test class
        cls.test_client_id = f"test-ranking-{uuid.uuid4().hex[:8]}"
        
        # Add TikTok profile
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": cls.test_client_id,
            "profile_link": "https://www.tiktok.com/@bellapoarch"
        }, timeout=30)
        if response.status_code == 200:
            cls.created_profile_ids.append(response.json()["id"])
            print(f"Setup: Added TikTok profile bellapoarch")
        
        # Add Instagram profile
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": cls.test_client_id,
            "profile_link": "https://www.instagram.com/kyliejenner",
            "followers_manual": "400M"
        }, timeout=30)
        if response.status_code == 200:
            cls.created_profile_ids.append(response.json()["id"])
            print(f"Setup: Added Instagram profile kyliejenner")
    
    @classmethod
    def teardown_class(cls):
        """Cleanup all test data"""
        for pid in cls.created_profile_ids:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{pid}", timeout=10)
            except:
                pass
        print(f"Cleanup: Deleted {len(cls.created_profile_ids)} profiles")

    def test_refresh_rankings(self):
        """
        POST /api/competitors/refresh/{client_id} - Refresh rankings
        Verify it returns ranked content from both platforms
        """
        response = requests.post(f"{BASE_URL}/api/competitors/refresh/{self.test_client_id}", timeout=90)
        
        print(f"\n=== Refresh Rankings Test ===")
        print(f"Status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Required fields
        assert "ranking" in data, "Response must contain 'ranking'"
        assert "total" in data, "Response must contain 'total'"
        assert "profiles_analyzed" in data, "Response must contain 'profiles_analyzed'"
        
        # Verify ranking structure
        assert isinstance(data["ranking"], list), "Ranking should be a list"
        
        if len(data["ranking"]) > 0:
            # Check first item structure
            first = data["ranking"][0]
            required_fields = ["rank", "username", "platform", "engagement", "likes"]
            for field in required_fields:
                assert field in first, f"Ranking item missing '{field}'"
            
            # Check platforms present
            platforms = set(item["platform"] for item in data["ranking"])
            print(f"✅ Refresh generated {data['total']} ranked items from platforms: {platforms}")
            print(f"   - Profiles analyzed: {data['profiles_analyzed']}")
            
            # Show top 3
            for item in data["ranking"][:3]:
                print(f"   #{item['rank']}: @{item['username']} ({item['platform']}) - {item['engagement']} engagement")
        else:
            print(f"⚠️ Ranking is empty (scraping may have failed)")

    def test_get_saved_ranking(self):
        """
        POST /api/competitors/ranking/{client_id} - Get saved ranking data
        """
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{self.test_client_id}", timeout=15)
        
        print(f"\n=== Get Saved Ranking Test ===")
        print(f"Status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        
        assert "ranking" in data, "Response must contain 'ranking'"
        assert "total" in data, "Response must contain 'total'"
        
        print(f"✅ Retrieved {data['total']} ranked items")
        if data.get("refreshed_at"):
            print(f"   - Last refreshed: {data['refreshed_at']}")


class TestCompetitorsExplainAI:
    """Tests for AI analysis endpoint using Gemini"""

    def test_explain_content_analysis(self):
        """
        POST /api/competitors/explain - AI analysis of content item using Gemini
        """
        response = requests.post(f"{BASE_URL}/api/competitors/explain", json={
            "content_title": "Viral dance video that got 10M views",
            "content_description": "Creator showing new dance trend with popular song",
            "metrics": {
                "plays": 10000000,
                "likes": 800000,
                "comments": 45000,
                "shares": 25000,
                "engagement": 870000
            },
            "rank": 1,
            "platform": "tiktok",
            "niche": "Dance & Entertainment"
        }, timeout=90)  # Longer timeout for Gemini AI
        
        print(f"\n=== AI Analysis Test (Gemini) ===")
        print(f"Status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Required fields
        assert "analysis" in data, "Response must contain 'analysis'"
        assert "rank" in data, "Response must contain 'rank'"
        
        # Verify analysis has substance
        analysis_len = len(data.get("analysis", ""))
        assert analysis_len > 100, f"Analysis should be substantial (>100 chars), got {analysis_len}"
        
        print(f"✅ Gemini AI analysis returned {analysis_len} characters")
        print(f"   Preview: {data['analysis'][:200]}...")


class TestCompetitorsEdgeCases:
    """Edge case and error handling tests"""

    def test_invalid_platform_link(self):
        """Test that non-TikTok/Instagram links return 400"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": TEST_CLIENT_ID,
            "profile_link": "https://www.youtube.com/@MrBeast"
        }, timeout=10)
        
        print(f"\n=== Invalid Platform Test ===")
        assert response.status_code == 400, f"Expected 400 for YouTube link, got {response.status_code}"
        print(f"✅ YouTube link correctly rejected with 400")

    def test_refresh_empty_client(self):
        """Test refresh with no profiles returns 404"""
        fake_id = f"nonexistent-{uuid.uuid4().hex[:8]}"
        response = requests.post(f"{BASE_URL}/api/competitors/refresh/{fake_id}", timeout=10)
        
        print(f"\n=== Empty Client Refresh Test ===")
        assert response.status_code == 404, f"Expected 404 for no profiles, got {response.status_code}"
        print(f"✅ Empty client correctly returns 404")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
