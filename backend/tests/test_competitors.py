"""
Tests for the Competitors feature API endpoints.
Tests: Add profile, list profiles, delete profile, refresh ranking, get ranking, AI explain
"""
import pytest
import requests
import os
import uuid

# Use the public URL for testing
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Use unique client_id to avoid conflicts with other test runs
TEST_CLIENT_ID = f"test-agent-{uuid.uuid4().hex[:8]}"

class TestCompetitorsProfiles:
    """Test competitor profile CRUD operations"""
    
    created_profile_id = None
    
    def test_add_competitor_profile_tiktok(self):
        """POST /api/competitors/profiles - Add a TikTok competitor profile"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "username": "khaby.lame",
                "platform": "tiktok"
            },
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "id" in data, "Response should contain 'id'"
        assert data["username"] == "khaby.lame", f"Username should be 'khaby.lame', got {data.get('username')}"
        assert data["platform"] == "tiktok", f"Platform should be 'tiktok', got {data.get('platform')}"
        assert data["client_id"] == TEST_CLIENT_ID
        
        # Store for later tests
        TestCompetitorsProfiles.created_profile_id = data["id"]
        print(f"✓ Created TikTok profile: {data['id']}, username: {data['username']}")
    
    def test_add_competitor_profile_instagram(self):
        """POST /api/competitors/profiles - Add an Instagram competitor profile"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "username": "cristiano",
                "platform": "instagram"
            },
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "id" in data
        assert data["username"] == "cristiano"
        assert data["platform"] == "instagram"
        print(f"✓ Created Instagram profile: {data['id']}, username: {data['username']}")
    
    def test_add_duplicate_profile(self):
        """POST /api/competitors/profiles - Adding duplicate returns existing profile"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json={
                "client_id": TEST_CLIENT_ID,
                "username": "khaby.lame",
                "platform": "tiktok"
            },
            headers={"Content-Type": "application/json"}
        )
        
        # Should return 200 with existing profile (not create new one)
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == TestCompetitorsProfiles.created_profile_id, "Should return same profile ID for duplicate"
        print(f"✓ Duplicate profile returns existing: {data['id']}")
    
    def test_list_profiles(self):
        """POST /api/competitors/profiles/list/{client_id} - List all profiles for client"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) >= 2, f"Should have at least 2 profiles, got {len(data)}"
        
        usernames = [p["username"] for p in data]
        assert "khaby.lame" in usernames, "Should contain khaby.lame profile"
        assert "cristiano" in usernames, "Should contain cristiano profile"
        print(f"✓ Listed {len(data)} profiles for client {TEST_CLIENT_ID}")


class TestCompetitorsRanking:
    """Test competitor ranking and refresh operations"""
    
    def test_refresh_ranking(self):
        """POST /api/competitors/refresh/{client_id} - Refresh and rank content"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/refresh/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"},
            timeout=60  # Scraping may take time
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "ranking" in data, "Response should contain 'ranking'"
        assert "total" in data, "Response should contain 'total'"
        assert isinstance(data["ranking"], list), "Ranking should be a list"
        
        if len(data["ranking"]) > 0:
            first_item = data["ranking"][0]
            assert "rank" in first_item, "Ranking items should have 'rank'"
            assert first_item["rank"] == 1, "First item should be rank 1"
            assert "engagement" in first_item, "Ranking items should have 'engagement'"
            assert "username" in first_item, "Ranking items should have 'username'"
            assert "platform" in first_item, "Ranking items should have 'platform'"
            print(f"✓ Refreshed ranking: {data['total']} items, top: @{first_item['username']} (engagement: {first_item['engagement']})")
        else:
            print(f"✓ Refreshed ranking: {data['total']} items (scraping may have failed to get content)")
    
    def test_get_ranking(self):
        """POST /api/competitors/ranking/{client_id} - Get saved ranking"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "ranking" in data, "Response should contain 'ranking'"
        assert "total" in data, "Response should contain 'total'"
        assert isinstance(data["ranking"], list), "Ranking should be a list"
        
        # Rankings should be sorted by rank
        if len(data["ranking"]) > 1:
            for i, item in enumerate(data["ranking"]):
                assert item["rank"] == i + 1, f"Item at index {i} should have rank {i+1}, got {item['rank']}"
        
        print(f"✓ Retrieved ranking: {data['total']} items")
    
    def test_refresh_no_profiles(self):
        """POST /api/competitors/refresh/{client_id} - Refresh with no profiles returns 404"""
        fake_client = f"nonexistent-client-{uuid.uuid4().hex[:8]}"
        response = requests.post(
            f"{BASE_URL}/api/competitors/refresh/{fake_client}",
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}: {response.text}"
        print("✓ Refresh with no profiles returns 404 as expected")


class TestCompetitorsExplain:
    """Test AI explanation endpoint"""
    
    def test_explain_content(self):
        """POST /api/competitors/explain - Get AI analysis of content"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/explain",
            json={
                "content_title": "Viral dance video",
                "content_description": "A trending dance challenge that went viral",
                "metrics": {
                    "plays": 5000000,
                    "likes": 500000,
                    "comments": 25000,
                    "shares": 10000
                },
                "rank": 1,
                "platform": "tiktok",
                "niche": "Entertainment"
            },
            headers={"Content-Type": "application/json"},
            timeout=60  # AI call may take time
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "analysis" in data, "Response should contain 'analysis'"
        assert "rank" in data, "Response should contain 'rank'"
        assert data["rank"] == 1
        assert len(data["analysis"]) > 50, "Analysis should have meaningful content"
        print(f"✓ AI analysis generated: {len(data['analysis'])} chars, rank: {data['rank']}")
    
    def test_explain_minimal_metrics(self):
        """POST /api/competitors/explain - Works with minimal metrics"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/explain",
            json={
                "content_title": "Test content",
                "content_description": "Simple test",
                "metrics": {"likes": 1000},
                "rank": 5,
                "platform": "instagram"
            },
            headers={"Content-Type": "application/json"},
            timeout=60
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "analysis" in data
        print(f"✓ AI analysis with minimal metrics: {len(data['analysis'])} chars")


class TestCompetitorsCleanup:
    """Cleanup test data - runs last"""
    
    def test_delete_profile(self):
        """POST /api/competitors/profiles/delete/{profile_id} - Delete a profile"""
        # First get the profiles to delete
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        
        if response.status_code == 200:
            profiles = response.json()
            for profile in profiles:
                del_response = requests.post(
                    f"{BASE_URL}/api/competitors/profiles/delete/{profile['id']}",
                    headers={"Content-Type": "application/json"}
                )
                assert del_response.status_code == 200, f"Delete failed: {del_response.text}"
                print(f"✓ Deleted profile: {profile['id']} ({profile['username']})")
        
        # Verify deletion
        verify_response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        
        assert verify_response.status_code == 200
        remaining = verify_response.json()
        assert len(remaining) == 0, f"Expected 0 profiles after cleanup, got {len(remaining)}"
        print(f"✓ Cleanup complete: 0 profiles remaining for {TEST_CLIENT_ID}")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
