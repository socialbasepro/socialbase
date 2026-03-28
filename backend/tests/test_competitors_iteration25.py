"""
Iteration 25: Competitors Feature Tests
- Instagram scraping via Apify (apify/instagram-reel-scraper)
- TikTok scraping via Apify (clockworks/tiktok-scraper)
- Notification settings (auto_update, email_time, inapp)
- In-app notifications (bell icon, unread count)
- Profile top 3 content endpoint
- Tab order: Profili first, Contenuti second
- 5-column content grid
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestCompetitorsIteration25:
    """Test Competitors feature with Instagram + TikTok support"""
    
    # Use a test client_id
    TEST_CLIENT_ID = "test-client-iteration25"
    TEST_USER_ID = "test-user-iteration25"
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        yield
        # Cleanup: delete test profiles
        try:
            profiles = self.session.post(f"{BASE_URL}/api/competitors/profiles/list/{self.TEST_CLIENT_ID}").json()
            for p in profiles:
                self.session.post(f"{BASE_URL}/api/competitors/profiles/delete/{p['id']}")
        except:
            pass
    
    # ---- NOTIFICATION SETTINGS TESTS ----
    
    def test_get_settings_default(self):
        """GET settings returns defaults for new client"""
        response = self.session.post(f"{BASE_URL}/api/competitors/settings/get/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "auto_update_enabled" in data
        assert "email_enabled" in data
        assert "email_time" in data
        assert "inapp_enabled" in data
        print(f"✅ Default settings: {data}")
    
    def test_save_settings(self):
        """Save notification settings"""
        payload = {
            "client_id": self.TEST_CLIENT_ID,
            "auto_update_enabled": True,
            "email_enabled": True,
            "email_time": "09:30",
            "inapp_enabled": True
        }
        response = self.session.post(f"{BASE_URL}/api/competitors/settings/save", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["auto_update_enabled"] == True
        assert data["email_enabled"] == True
        assert data["email_time"] == "09:30"
        assert data["inapp_enabled"] == True
        print(f"✅ Settings saved: {data}")
    
    def test_get_settings_after_save(self):
        """Verify settings persist after save"""
        # First save
        payload = {
            "client_id": self.TEST_CLIENT_ID,
            "auto_update_enabled": True,
            "email_enabled": False,
            "email_time": "14:00",
            "inapp_enabled": True
        }
        self.session.post(f"{BASE_URL}/api/competitors/settings/save", json=payload)
        
        # Then get
        response = self.session.post(f"{BASE_URL}/api/competitors/settings/get/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data["auto_update_enabled"] == True
        assert data["email_enabled"] == False
        assert data["email_time"] == "14:00"
        print(f"✅ Settings persisted correctly")
    
    # ---- NOTIFICATION ENDPOINTS TESTS ----
    
    def test_get_unread_count(self):
        """Get unread notification count"""
        response = self.session.post(f"{BASE_URL}/api/notifications/unread/{self.TEST_USER_ID}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "count" in data
        assert isinstance(data["count"], int)
        print(f"✅ Unread count: {data['count']}")
    
    def test_get_notifications_list(self):
        """Get notifications list"""
        response = self.session.post(f"{BASE_URL}/api/notifications/list/{self.TEST_USER_ID}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✅ Notifications list: {len(data)} items")
    
    def test_mark_notifications_read(self):
        """Mark all notifications as read"""
        payload = {
            "user_id": self.TEST_USER_ID,
            "mark_all": True
        }
        response = self.session.post(f"{BASE_URL}/api/notifications/mark-read", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("status") == "ok"
        print(f"✅ Notifications marked as read")
    
    # ---- PROFILE TESTS (TikTok + Instagram) ----
    
    def test_add_tiktok_profile(self):
        """Add TikTok profile via link"""
        payload = {
            "client_id": self.TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@khaby00"
        }
        response = self.session.post(f"{BASE_URL}/api/competitors/profiles", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["platform"] == "tiktok"
        assert data["username"] == "khaby00"
        assert "id" in data
        print(f"✅ TikTok profile added: @{data['username']} (id={data['id']})")
        return data
    
    def test_add_instagram_profile(self):
        """Add Instagram profile via link - should work now with Apify"""
        payload = {
            "client_id": self.TEST_CLIENT_ID,
            "profile_link": "https://www.instagram.com/khaby00"
        }
        response = self.session.post(f"{BASE_URL}/api/competitors/profiles", json=payload)
        # Instagram should now be accepted (not rejected like in iteration 24)
        assert response.status_code == 200, f"Expected 200 for Instagram, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["platform"] == "instagram"
        assert data["username"] == "khaby00"
        assert "id" in data
        print(f"✅ Instagram profile added: @{data['username']} (id={data['id']})")
        return data
    
    def test_list_profiles(self):
        """List all profiles for a client"""
        # First add a profile
        self.session.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": self.TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@test_profile_list"
        })
        
        response = self.session.post(f"{BASE_URL}/api/competitors/profiles/list/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✅ Listed {len(data)} profiles")
    
    def test_invalid_link_rejected(self):
        """Invalid links should be rejected"""
        payload = {
            "client_id": self.TEST_CLIENT_ID,
            "profile_link": "https://www.youtube.com/@someuser"
        }
        response = self.session.post(f"{BASE_URL}/api/competitors/profiles", json=payload)
        assert response.status_code == 400, f"Expected 400 for invalid link, got {response.status_code}"
        print(f"✅ Invalid link correctly rejected")
    
    # ---- TOP CONTENT ENDPOINT ----
    
    def test_get_profile_top_content(self):
        """Get top 3 content for a profile"""
        # First add a profile
        add_response = self.session.post(f"{BASE_URL}/api/competitors/profiles", json={
            "client_id": self.TEST_CLIENT_ID,
            "profile_link": "https://www.tiktok.com/@test_top_content"
        })
        profile_id = add_response.json().get("id", "nonexistent")
        
        response = self.session.post(f"{BASE_URL}/api/competitors/top-content/{profile_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        assert len(data) <= 3, "Should return at most 3 items"
        print(f"✅ Top content endpoint works: {len(data)} items")
    
    # ---- RANKING ENDPOINT ----
    
    def test_get_ranking(self):
        """Get competitor ranking"""
        response = self.session.post(f"{BASE_URL}/api/competitors/ranking/{self.TEST_CLIENT_ID}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "ranking" in data
        assert "total" in data
        print(f"✅ Ranking endpoint works: {data['total']} items")


class TestNotificationEndpointsQuick:
    """Quick tests for notification endpoints without auth"""
    
    def test_unread_count_endpoint_exists(self):
        """Verify unread count endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/notifications/unread/test-user-123")
        assert response.status_code == 200
        assert "count" in response.json()
        print("✅ /api/notifications/unread/{user_id} endpoint works")
    
    def test_notifications_list_endpoint_exists(self):
        """Verify notifications list endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/notifications/list/test-user-123")
        assert response.status_code == 200
        assert isinstance(response.json(), list)
        print("✅ /api/notifications/list/{user_id} endpoint works")
    
    def test_mark_read_endpoint_exists(self):
        """Verify mark-read endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/notifications/mark-read", json={
            "user_id": "test-user-123",
            "mark_all": True
        })
        assert response.status_code == 200
        print("✅ /api/notifications/mark-read endpoint works")


class TestSettingsEndpointsQuick:
    """Quick tests for settings endpoints"""
    
    def test_get_settings_endpoint_exists(self):
        """Verify get settings endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/competitors/settings/get/test-client-123")
        assert response.status_code == 200
        data = response.json()
        assert "auto_update_enabled" in data
        assert "email_enabled" in data
        assert "email_time" in data
        assert "inapp_enabled" in data
        print("✅ /api/competitors/settings/get/{client_id} endpoint works")
    
    def test_save_settings_endpoint_exists(self):
        """Verify save settings endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/competitors/settings/save", json={
            "client_id": "test-client-123",
            "auto_update_enabled": True,
            "email_enabled": False,
            "email_time": "08:00",
            "inapp_enabled": True
        })
        assert response.status_code == 200
        print("✅ /api/competitors/settings/save endpoint works")


class TestTopContentEndpoint:
    """Test top-content endpoint"""
    
    def test_top_content_returns_list(self):
        """Top content endpoint returns a list"""
        response = requests.post(f"{BASE_URL}/api/competitors/top-content/nonexistent-profile-id")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print("✅ /api/competitors/top-content/{profile_id} returns list")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
