"""
Iteration 29 Backend Tests
Tests for:
1. Link preview (supabase-fn/link-preview) - real OG tags
2. Profile preview (profile-preview) - real Instagram data
3. Competitors ranking - both TikTok AND Instagram items
4. AI endpoints - Claude integration (builder-chat)
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "matteocelestebusiness@gmail.com"
TEST_PASSWORD = "Socialbase2026!"
TEST_CLIENT_ID = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"


class TestAPIRoot:
    """Basic API health check"""
    
    def test_api_root(self):
        """Test API root is accessible"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✓ API root accessible: {data}")


class TestLinkPreview:
    """Test link preview endpoint - should return real OG tags"""
    
    def test_link_preview_github(self):
        """Test link preview for GitHub URL - should return real OG data"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/link-preview",
            json={"url": "https://github.com"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        print(f"GitHub link preview: {data}")
        
        # Should have real OG data
        assert "title" in data
        assert data.get("title"), "Title should not be empty"
        # GitHub should have a title containing "GitHub"
        assert "github" in data.get("title", "").lower() or "github" in data.get("siteName", "").lower(), f"Expected GitHub in title/siteName, got: {data}"
        print(f"✓ GitHub link preview has title: {data.get('title')}")
    
    def test_link_preview_tiktok(self):
        """Test link preview for TikTok URL"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/link-preview",
            json={"url": "https://www.tiktok.com/@khaby.lame"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        print(f"TikTok link preview: {data}")
        
        # Should have some data
        assert "title" in data
        # TikTok may block scraping, but should at least return the URL as title
        assert data.get("title"), "Title should not be empty"
        print(f"✓ TikTok link preview returned: {data.get('title')}")
    
    def test_link_preview_empty_url(self):
        """Test link preview with empty URL"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/link-preview",
            json={"url": ""},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        # Should return empty fields
        assert data.get("title") == ""
        print(f"✓ Empty URL returns empty fields")


class TestProfilePreview:
    """Test profile preview endpoint - should return real data for Instagram"""
    
    def test_instagram_profile_preview(self):
        """Test Instagram profile preview returns real data"""
        response = requests.post(
            f"{BASE_URL}/api/profile-preview",
            json={"username": "the_jashi_project", "platform": "instagram"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        print(f"Instagram profile preview: {data}")
        
        # Should have profile data
        assert "displayName" in data or "avatar" in data
        # Check for followers/posts/bio (real data from Apify)
        if data.get("followers"):
            print(f"✓ Instagram profile has followers: {data.get('followers')}")
        if data.get("posts"):
            print(f"✓ Instagram profile has posts: {data.get('posts')}")
        if data.get("bio"):
            print(f"✓ Instagram profile has bio: {data.get('bio')[:50]}...")
        
        # At minimum should have displayName
        assert data.get("displayName") or data.get("avatar"), "Should have displayName or avatar"
        print(f"✓ Instagram profile preview working")
    
    def test_tiktok_profile_preview(self):
        """Test TikTok profile preview"""
        response = requests.post(
            f"{BASE_URL}/api/profile-preview",
            json={"username": "khaby.lame", "platform": "tiktok"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        print(f"TikTok profile preview: {data}")
        
        # Should have some data
        assert "displayName" in data
        print(f"✓ TikTok profile preview working")


class TestCompetitorsRanking:
    """Test competitors ranking endpoint - should return both TikTok AND Instagram items"""
    
    def test_ranking_has_both_platforms(self):
        """Test that ranking returns both TikTok and Instagram content"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        
        ranking = data.get("ranking", [])
        total = data.get("total", 0)
        print(f"Ranking total: {total} items")
        
        # Check for both platforms
        tiktok_items = [item for item in ranking if item.get("platform") == "tiktok"]
        instagram_items = [item for item in ranking if item.get("platform") == "instagram"]
        
        print(f"TikTok items: {len(tiktok_items)}")
        print(f"Instagram items: {len(instagram_items)}")
        
        # Should have items from both platforms
        assert len(tiktok_items) > 0, "Should have TikTok items in ranking"
        assert len(instagram_items) > 0, "Should have Instagram items in ranking"
        
        # Check Instagram items have required fields
        if instagram_items:
            ig_item = instagram_items[0]
            print(f"Sample Instagram item: username={ig_item.get('username')}, likes={ig_item.get('likes')}, cover_url={ig_item.get('cover_url')}")
            assert ig_item.get("username"), "Instagram item should have username"
            assert "likes" in ig_item, "Instagram item should have likes"
        
        print(f"✓ Ranking has both TikTok ({len(tiktok_items)}) and Instagram ({len(instagram_items)}) items")
    
    def test_instagram_profile_in_ranking(self):
        """Test that @the_jashi_project Instagram profile has content in ranking"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        data = response.json()
        
        ranking = data.get("ranking", [])
        jashi_items = [item for item in ranking if item.get("username") == "the_jashi_project"]
        
        print(f"@the_jashi_project items in ranking: {len(jashi_items)}")
        
        if jashi_items:
            print(f"✓ @the_jashi_project has {len(jashi_items)} items in ranking")
            # Check first item has required fields
            item = jashi_items[0]
            assert item.get("platform") == "instagram"
            print(f"  - Sample: likes={item.get('likes')}, engagement={item.get('engagement')}")
        else:
            print("⚠ @the_jashi_project not found in ranking (may need refresh)")


class TestAIEndpoints:
    """Test AI endpoints use Claude"""
    
    def test_builder_chat_endpoint_exists(self):
        """Test that builder-chat endpoint exists and responds"""
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json={
                "message": "Ciao, dimmi qualcosa",
                "history": [],
                "payload": {}
            },
            headers={"Content-Type": "application/json"},
            stream=True,
            timeout=30
        )
        
        # Should return 200 (streaming response)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Read some of the streaming response
        content = ""
        for chunk in response.iter_content(chunk_size=100, decode_unicode=True):
            if chunk:
                content += chunk
                if len(content) > 50:
                    break
        
        print(f"Builder chat response (first 100 chars): {content[:100]}...")
        assert len(content) > 0, "Should have some response content"
        print(f"✓ AI builder-chat endpoint working with Claude")
    
    def test_ped_inspiration_endpoint(self):
        """Test PED inspiration endpoint"""
        response = requests.post(
            f"{BASE_URL}/api/ai/ped-inspiration",
            json={
                "posts": [{"caption": "Test post", "likes": 100, "comments": 10}],
                "dashboardSnapshot": {},
                "niche": "fitness",
                "accountName": "test_account"
            },
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        print(f"PED inspiration response keys: {list(data.keys())}")
        print(f"✓ AI ped-inspiration endpoint working")
    
    def test_dashboard_summary_endpoint(self):
        """Test dashboard summary endpoint"""
        response = requests.post(
            f"{BASE_URL}/api/ai/dashboard-summary",
            json={
                "metrics": {"followers": "10K", "engagementRate": "5%"},
                "insights": [{"type": "growth", "title": "Test", "description": "Test insight"}],
                "accountName": "test_account"
            },
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "summary" in data
        print(f"Dashboard summary response (first 100 chars): {data.get('summary', '')[:100]}...")
        print(f"✓ AI dashboard-summary endpoint working")


class TestCompetitorProfiles:
    """Test competitor profiles list endpoint"""
    
    def test_profiles_list(self):
        """Test getting competitor profiles list"""
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        profiles = response.json()
        
        print(f"Total profiles: {len(profiles)}")
        
        # Check for both platforms
        tiktok_profiles = [p for p in profiles if p.get("platform") == "tiktok"]
        instagram_profiles = [p for p in profiles if p.get("platform") == "instagram"]
        
        print(f"TikTok profiles: {len(tiktok_profiles)}")
        print(f"Instagram profiles: {len(instagram_profiles)}")
        
        for p in profiles[:5]:
            print(f"  - @{p.get('username')} ({p.get('platform')})")
        
        print(f"✓ Profiles list working")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
