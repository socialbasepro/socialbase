"""
Backend tests for Competitors feature - UI v2 testing
Testing: cover_url field, rich card data, AI analysis, dialog embed support

Features tested:
- POST /api/competitors/profiles - Add TikTok/Instagram profiles
- POST /api/competitors/refresh/{client_id} - Verify cover_url in ranking items
- POST /api/competitors/explain - AI analysis for content
- Proper cleanup of test data
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Unique test client ID for this test run
TEST_CLIENT_ID = "test-ui-v2"


class TestCompetitorsUIv2:
    """Tests for the updated Competitors feature with rich cards and cover_url"""
    
    @pytest.fixture(autouse=True)
    def setup_and_cleanup(self):
        """Setup and cleanup test data"""
        self.created_profile_ids = []
        yield
        # Cleanup: Delete all created profiles
        for profile_id in self.created_profile_ids:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}")
                print(f"Cleaned up profile: {profile_id}")
            except:
                pass
    
    def test_add_tiktok_profile_returns_required_fields(self):
        """Test adding TikTok profile returns all fields needed for rich cards"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "profile_link": "https://www.tiktok.com/@khaby.lame"
            }
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Store for cleanup
        if "id" in data:
            self.created_profile_ids.append(data["id"])
        
        # Verify required fields for profile card display
        assert "id" in data, "Missing 'id' field"
        assert "username" in data, "Missing 'username' field"
        assert "platform" in data and data["platform"] == "tiktok", "Missing or wrong 'platform'"
        assert "display_name" in data, "Missing 'display_name' field"
        assert "avatar_url" in data, "Missing 'avatar_url' field"
        assert "followers" in data, "Missing 'followers' field"
        assert "profile_link" in data, "Missing 'profile_link' field"
        
        print(f"TikTok profile added: @{data.get('username')}, followers={data.get('followers')}")
    
    def test_refresh_ranking_includes_cover_url_field(self):
        """Test that refresh ranking response includes cover_url field for video thumbnails"""
        # First add a profile
        profile_response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "profile_link": "https://www.tiktok.com/@addisonre"
            }
        )
        
        assert profile_response.status_code == 200
        profile_data = profile_response.json()
        if "id" in profile_data:
            self.created_profile_ids.append(profile_data["id"])
        
        # Refresh to get ranking with cover_url
        refresh_response = requests.post(
            f"{BASE_URL}/api/competitors/refresh/{TEST_CLIENT_ID}"
        )
        
        assert refresh_response.status_code == 200, f"Refresh failed: {refresh_response.text}"
        data = refresh_response.json()
        
        assert "ranking" in data, "Missing 'ranking' in response"
        assert "total" in data, "Missing 'total' in response"
        assert len(data["ranking"]) > 0, "Ranking should not be empty"
        
        # Check first ranked item has required fields for RankingCard component
        item = data["ranking"][0]
        required_fields = [
            "rank", "profile_id", "username", "platform", "display_name",
            "avatar_url", "id", "description", "plays", "likes", "comments",
            "shares", "engagement", "url", "cover_url"
        ]
        
        for field in required_fields:
            assert field in item, f"Missing '{field}' in ranking item"
        
        print(f"Ranking item has cover_url: {item.get('cover_url')}")
        print(f"Ranking item engagement: {item.get('engagement')}")
    
    def test_ranking_item_structure_for_detail_dialog(self):
        """Test ranking items have all fields needed for TikTok embed dialog"""
        # Get current ranking
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}"
        )
        
        if response.status_code == 200 and response.json().get("ranking"):
            item = response.json()["ranking"][0]
            
            # Fields needed for detail dialog
            dialog_fields = [
                "rank", "username", "platform", "display_name", "avatar_url",
                "description", "plays", "likes", "comments", "shares", 
                "engagement", "url", "cover_url"
            ]
            
            for field in dialog_fields:
                assert field in item, f"Dialog needs '{field}' field"
            
            # Check if URL can be used for TikTok embed (needs /video/ pattern)
            url = item.get("url", "")
            if "/video/" in url:
                print(f"URL is embeddable: {url}")
            else:
                print(f"URL is profile link (no embed): {url}")
            
            # Check profile_metrics for enhanced dialog display
            if "profile_metrics" in item and item["profile_metrics"]:
                metrics = item["profile_metrics"]
                print(f"Profile metrics available: followers={metrics.get('followers')}, engagement_rate={metrics.get('engagement_rate')}%")
    
    def test_ai_explain_endpoint(self):
        """Test AI analysis endpoint returns analysis text"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/explain",
            json={
                "content_title": "Dance challenge with trending audio",
                "content_description": "A viral dance challenge video with 1M views",
                "metrics": {
                    "plays": 1000000,
                    "likes": 50000,
                    "comments": 2500,
                    "shares": 1000,
                    "engagement": 53500
                },
                "rank": 1,
                "platform": "tiktok",
                "niche": "entertainment"
            }
        )
        
        assert response.status_code == 200, f"Explain failed: {response.text}"
        data = response.json()
        
        assert "analysis" in data, "Missing 'analysis' in response"
        assert "rank" in data, "Missing 'rank' in response"
        assert len(data["analysis"]) > 50, "Analysis text too short"
        
        print(f"AI analysis length: {len(data['analysis'])} characters")
        print(f"Analysis preview: {data['analysis'][:150]}...")
    
    def test_add_instagram_profile_returns_required_fields(self):
        """Test adding Instagram profile returns all fields needed for rich cards"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "profile_link": "https://www.instagram.com/nike/"
            }
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        if "id" in data:
            self.created_profile_ids.append(data["id"])
        
        # Verify required fields
        assert "id" in data
        assert "username" in data
        assert "platform" in data and data["platform"] == "instagram"
        assert "display_name" in data
        assert "avatar_url" in data
        
        print(f"Instagram profile added: @{data.get('username')}, followers={data.get('followers')}")
    
    def test_invalid_link_returns_400(self):
        """Test that invalid profile links return 400 error"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "profile_link": "https://www.youtube.com/@someuser"
            }
        )
        
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("Invalid link correctly returns 400")
    
    def test_refresh_nonexistent_client_returns_404(self):
        """Test refreshing non-existent client returns 404"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/refresh/nonexistent-client-{uuid.uuid4().hex[:8]}"
        )
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("Non-existent client correctly returns 404")
    
    def test_delete_profile_and_content(self):
        """Test deleting profile also cleans up associated content"""
        # Create a profile
        create_response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "profile_link": "https://www.tiktok.com/@zachking"
            }
        )
        
        assert create_response.status_code == 200
        profile_id = create_response.json().get("id")
        
        # Delete it
        delete_response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}"
        )
        
        assert delete_response.status_code == 200
        assert delete_response.json().get("status") == "deleted"
        print(f"Profile {profile_id} deleted successfully")


class TestCompetitorsCoverUrlExtraction:
    """Tests specifically for cover_url extraction from TikTok itemList"""
    
    @pytest.fixture(autouse=True)
    def setup_and_cleanup(self):
        """Setup and cleanup test data"""
        self.created_profile_ids = []
        yield
        for profile_id in self.created_profile_ids:
            try:
                requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}")
            except:
                pass
    
    def test_cover_url_field_present_in_ranking(self):
        """Verify cover_url field exists in ranking items (may be null for estimated content)"""
        # Use a TikTok profile that may have itemList available
        profile_response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "profile_link": "https://www.tiktok.com/@tiktok"
            }
        )
        
        if profile_response.status_code == 200:
            self.created_profile_ids.append(profile_response.json().get("id"))
        
        # Refresh to get ranking
        refresh_response = requests.post(
            f"{BASE_URL}/api/competitors/refresh/{TEST_CLIENT_ID}"
        )
        
        if refresh_response.status_code == 200:
            ranking = refresh_response.json().get("ranking", [])
            for item in ranking:
                # cover_url field must exist (can be null or string)
                assert "cover_url" in item, "cover_url field missing from ranking item"
                cover = item.get("cover_url")
                if cover:
                    print(f"Found cover_url: {cover[:80]}...")
                else:
                    print(f"cover_url is null (estimated content) for: {item.get('description', '')[:50]}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
