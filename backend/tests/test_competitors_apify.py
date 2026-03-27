"""
Test suite for Competitors feature with Apify TikTok scraping
Tests: Profile CRUD, Refresh with Apify, Ranking, AI Explain
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "matteocelestebusiness@gmail.com"
TEST_PASSWORD = "Socialbase2026!"

class TestCompetitorsAPI:
    """Test Competitors API endpoints"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "access_token" in data, "No access_token in response"
        return data["access_token"]
    
    @pytest.fixture(scope="class")
    def client_id(self, auth_token):
        """Get a client_id (brand) for testing - use 'Test Brand Matteo'"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Query clients directly
        response = requests.post(f"{BASE_URL}/api/db/clients/query",
            json={"filters": {}}, headers=headers)
        assert response.status_code == 200
        result = response.json()
        
        # Handle both list and dict with 'data' key
        clients = result.get("data", result) if isinstance(result, dict) else result
        assert len(clients) > 0, "No clients/brands found"
        
        # Find 'Test Brand Matteo' or use first client
        for client in clients:
            if client.get("name") == "Test Brand Matteo":
                return client["id"]
        
        return clients[0]["id"]
    
    def test_01_add_tiktok_profile(self, auth_token, client_id):
        """Test POST /api/competitors/profiles - add TikTok profile"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Add a real TikTok profile
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", 
            json={
                "client_id": client_id,
                "profile_link": "https://www.tiktok.com/@khaby.lame"
            }, headers=headers)
        
        assert response.status_code == 200, f"Failed to add profile: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "id" in data, "No id in response"
        assert "username" in data, "No username in response"
        assert data["platform"] == "tiktok", f"Expected tiktok platform, got {data.get('platform')}"
        assert data["username"] == "khaby.lame", f"Expected khaby.lame, got {data.get('username')}"
        print(f"✓ Added TikTok profile: @{data['username']}")
    
    def test_02_add_duplicate_profile(self, auth_token, client_id):
        """Test adding duplicate profile returns existing"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", 
            json={
                "client_id": client_id,
                "profile_link": "https://www.tiktok.com/@khaby.lame"
            }, headers=headers)
        
        # Should return existing profile, not error
        assert response.status_code == 200, f"Duplicate add failed: {response.text}"
        data = response.json()
        assert data["username"] == "khaby.lame"
        print("✓ Duplicate profile returns existing")
    
    def test_03_reject_instagram_link(self, auth_token, client_id):
        """Test that Instagram links are rejected"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", 
            json={
                "client_id": client_id,
                "profile_link": "https://www.instagram.com/cristiano"
            }, headers=headers)
        
        assert response.status_code == 400, f"Expected 400 for Instagram, got {response.status_code}"
        data = response.json()
        assert "Instagram" in data.get("detail", ""), "Error should mention Instagram"
        print("✓ Instagram links correctly rejected")
    
    def test_04_list_profiles(self, auth_token, client_id):
        """Test POST /api/competitors/profiles/list/{client_id}"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{client_id}", 
            json={}, headers=headers)
        
        assert response.status_code == 200, f"List profiles failed: {response.text}"
        profiles = response.json()
        
        assert isinstance(profiles, list), "Response should be a list"
        assert len(profiles) >= 1, "Should have at least 1 profile"
        
        # Verify profile structure
        profile = profiles[0]
        assert "id" in profile
        assert "username" in profile
        assert "platform" in profile
        print(f"✓ Listed {len(profiles)} profiles")
    
    def test_05_get_ranking_empty(self, auth_token, client_id):
        """Test POST /api/competitors/ranking/{client_id} - may be empty initially"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{client_id}", 
            json={}, headers=headers)
        
        assert response.status_code == 200, f"Get ranking failed: {response.text}"
        data = response.json()
        
        assert "ranking" in data, "Response should have ranking field"
        assert "total" in data, "Response should have total field"
        print(f"✓ Ranking has {data['total']} items")
    
    def test_06_refresh_with_apify(self, auth_token, client_id):
        """Test POST /api/competitors/refresh/{client_id} - Apify scraping (slow)"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        print("Starting Apify refresh (may take 30-60 seconds)...")
        start_time = time.time()
        
        response = requests.post(f"{BASE_URL}/api/competitors/refresh/{client_id}", 
            json={}, headers=headers, timeout=120)
        
        elapsed = time.time() - start_time
        print(f"Refresh completed in {elapsed:.1f}s")
        
        assert response.status_code == 200, f"Refresh failed: {response.text}"
        data = response.json()
        
        assert "ranking" in data, "Response should have ranking"
        assert "total" in data, "Response should have total"
        assert "profiles_analyzed" in data, "Response should have profiles_analyzed"
        
        # Verify ranking structure if we have content
        if data["total"] > 0:
            item = data["ranking"][0]
            assert "rank" in item, "Ranking item should have rank"
            assert "username" in item, "Ranking item should have username"
            assert "engagement" in item, "Ranking item should have engagement"
            assert "url" in item, "Ranking item should have url"
            print(f"✓ Refresh returned {data['total']} content items from {data['profiles_analyzed']} profiles")
        else:
            print("✓ Refresh completed but no content in last 7 days")
    
    def test_07_get_ranking_after_refresh(self, auth_token, client_id):
        """Test ranking endpoint after refresh"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{client_id}", 
            json={}, headers=headers)
        
        assert response.status_code == 200
        data = response.json()
        
        # Should have refreshed_at if we have content
        if data["total"] > 0:
            assert data.get("refreshed_at"), "Should have refreshed_at timestamp"
            print(f"✓ Ranking has {data['total']} items, refreshed at {data['refreshed_at']}")
        else:
            print("✓ Ranking endpoint works (no content)")
    
    def test_08_explain_content(self, auth_token, client_id):
        """Test POST /api/competitors/explain - AI analysis"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # First get ranking to get a content item
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{client_id}", 
            json={}, headers=headers)
        ranking = response.json().get("ranking", [])
        
        if not ranking:
            pytest.skip("No ranking content to analyze")
        
        content = ranking[0]
        
        response = requests.post(f"{BASE_URL}/api/competitors/explain", 
            json={
                "content_title": content.get("description", "Test content")[:100],
                "content_description": content.get("description", ""),
                "metrics": {
                    "plays": content.get("plays", 0),
                    "likes": content.get("likes", 0),
                    "comments": content.get("comments", 0),
                    "shares": content.get("shares", 0),
                    "engagement": content.get("engagement", 0)
                },
                "rank": content.get("rank", 1),
                "platform": "tiktok",
                "niche": "Test"
            }, headers=headers)
        
        assert response.status_code == 200, f"Explain failed: {response.text}"
        data = response.json()
        
        assert "analysis" in data, "Response should have analysis"
        assert len(data["analysis"]) > 50, "Analysis should be substantial"
        print(f"✓ AI analysis generated ({len(data['analysis'])} chars)")
    
    def test_09_add_second_profile(self, auth_token, client_id):
        """Add another profile for testing delete"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", 
            json={
                "client_id": client_id,
                "profile_link": "https://www.tiktok.com/@charlidamelio"
            }, headers=headers)
        
        assert response.status_code == 200, f"Failed to add profile: {response.text}"
        data = response.json()
        assert data["username"] == "charlidamelio"
        print(f"✓ Added second profile: @{data['username']}")
        return data["id"]
    
    def test_10_delete_profile(self, auth_token, client_id):
        """Test POST /api/competitors/profiles/delete/{profile_id}"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # First list profiles to get one to delete
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{client_id}", 
            json={}, headers=headers)
        profiles = response.json()
        
        # Find charlidamelio profile to delete
        profile_to_delete = None
        for p in profiles:
            if p["username"] == "charlidamelio":
                profile_to_delete = p
                break
        
        if not profile_to_delete:
            pytest.skip("No charlidamelio profile to delete")
        
        profile_id = profile_to_delete["id"]
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/delete/{profile_id}", 
            json={}, headers=headers)
        
        assert response.status_code == 200, f"Delete failed: {response.text}"
        data = response.json()
        assert data.get("status") == "deleted"
        
        # Verify deletion
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{client_id}", 
            json={}, headers=headers)
        profiles_after = response.json()
        
        deleted_usernames = [p["username"] for p in profiles_after]
        assert "charlidamelio" not in deleted_usernames, "Profile should be deleted"
        print("✓ Profile deleted successfully")


class TestCompetitorsEdgeCases:
    """Test edge cases and error handling"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        assert response.status_code == 200
        return response.json()["access_token"]
    
    def test_invalid_link(self, auth_token):
        """Test invalid link handling"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/profiles", 
            json={
                "client_id": "test-client-id",
                "link": "not-a-valid-url"
            }, headers=headers)
        
        # 400 or 422 are both acceptable for validation errors
        assert response.status_code in [400, 422], f"Expected 400/422, got {response.status_code}"
        print("✓ Invalid link rejected")
    
    def test_refresh_no_profiles(self, auth_token):
        """Test refresh with non-existent client"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        response = requests.post(f"{BASE_URL}/api/competitors/refresh/non-existent-client-id", 
            json={}, headers=headers)
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("✓ Refresh with no profiles returns 404")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
