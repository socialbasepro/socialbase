"""
Iteration 28 Backend Tests
Tests for 4 bug fixes:
1. Post-login redirect to /accounts (not /dashboard)
2. TopBar shows user avatar (not bell icon)
3. Builder delete confirmation with NodeDeleteButton
4. Instagram scraping works like TikTok on Competitors page
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestBackendAPIs:
    """Test backend API endpoints for iteration 28 bug fixes"""
    
    def test_api_root_accessible(self):
        """Test API root is accessible"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print("PASS: API root accessible")
    
    def test_competitors_ranking_returns_both_platforms(self):
        """Test that ranking endpoint returns BOTH TikTok AND Instagram items"""
        client_id = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{client_id}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        
        # Check ranking exists
        assert "ranking" in data
        ranking = data["ranking"]
        assert len(ranking) > 0, "Ranking should have items"
        
        # Check for both platforms
        platforms = set(item["platform"] for item in ranking)
        assert "tiktok" in platforms, "Should have TikTok items"
        assert "instagram" in platforms, "Should have Instagram items"
        
        # Count items per platform
        tiktok_count = sum(1 for item in ranking if item["platform"] == "tiktok")
        instagram_count = sum(1 for item in ranking if item["platform"] == "instagram")
        
        print(f"PASS: Ranking has {tiktok_count} TikTok items and {instagram_count} Instagram items")
    
    def test_instagram_items_have_required_fields(self):
        """Test Instagram items have all required fields (likes, plays, cover_url)"""
        client_id = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{client_id}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        
        instagram_items = [item for item in data["ranking"] if item["platform"] == "instagram"]
        assert len(instagram_items) > 0, "Should have Instagram items"
        
        for item in instagram_items[:5]:  # Check first 5
            assert "likes" in item, f"Item {item.get('id')} missing likes"
            assert "plays" in item, f"Item {item.get('id')} missing plays"
            assert "cover_url" in item, f"Item {item.get('id')} missing cover_url"
            assert "username" in item, f"Item {item.get('id')} missing username"
            assert "description" in item, f"Item {item.get('id')} missing description"
            assert item["likes"] >= 0, "Likes should be non-negative"
            assert item["plays"] >= 0, "Plays should be non-negative"
        
        print(f"PASS: Instagram items have all required fields (checked {len(instagram_items[:5])} items)")
    
    def test_the_jashi_project_instagram_profile_exists(self):
        """Test that the_jashi_project Instagram profile exists and has content"""
        client_id = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{client_id}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        
        jashi_items = [
            item for item in data["ranking"] 
            if item["username"] == "the_jashi_project" and item["platform"] == "instagram"
        ]
        
        assert len(jashi_items) > 0, "Should have items from the_jashi_project Instagram"
        print(f"PASS: Found {len(jashi_items)} Instagram items from @the_jashi_project")
    
    def test_competitors_profiles_list(self):
        """Test profiles list endpoint returns profiles with platform info"""
        client_id = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{client_id}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        profiles = response.json()
        
        assert isinstance(profiles, list), "Should return a list"
        
        # Check for both platforms in profiles
        platforms = set(p["platform"] for p in profiles)
        
        for profile in profiles:
            assert "id" in profile
            assert "username" in profile
            assert "platform" in profile
            assert profile["platform"] in ["tiktok", "instagram"]
        
        tiktok_profiles = [p for p in profiles if p["platform"] == "tiktok"]
        instagram_profiles = [p for p in profiles if p["platform"] == "instagram"]
        
        print(f"PASS: Found {len(tiktok_profiles)} TikTok profiles and {len(instagram_profiles)} Instagram profiles")
    
    def test_competitors_settings_get(self):
        """Test settings endpoint works"""
        client_id = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
        response = requests.post(
            f"{BASE_URL}/api/competitors/settings/get/{client_id}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        settings = response.json()
        
        # Check settings structure
        assert "auto_update_enabled" in settings
        assert "email_enabled" in settings
        assert "inapp_enabled" in settings
        
        print("PASS: Settings endpoint returns correct structure")
    
    def test_instagram_content_has_cover_images(self):
        """Test Instagram content has cover images (cover_url)"""
        client_id = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{client_id}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        
        instagram_items = [item for item in data["ranking"] if item["platform"] == "instagram"]
        items_with_cover = [item for item in instagram_items if item.get("cover_url")]
        
        # At least 50% should have cover images
        coverage_rate = len(items_with_cover) / len(instagram_items) if instagram_items else 0
        assert coverage_rate >= 0.5, f"Only {coverage_rate*100:.0f}% of Instagram items have cover images"
        
        print(f"PASS: {len(items_with_cover)}/{len(instagram_items)} Instagram items have cover images ({coverage_rate*100:.0f}%)")


class TestAuthRedirect:
    """Test auth-related endpoints (redirect behavior tested in frontend)"""
    
    def test_supabase_fn_endpoint_exists(self):
        """Test supabase function proxy endpoint exists"""
        # Just check the endpoint doesn't 500
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/test",
            headers={"Content-Type": "application/json"},
            json={}
        )
        # Should return 200, 400, 401, or 422 - not 500
        # 404 is acceptable if function doesn't exist
        assert response.status_code != 500, f"Server error: {response.status_code}"
        print(f"PASS: Supabase function proxy endpoint exists (status: {response.status_code})")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
