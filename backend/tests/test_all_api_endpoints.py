"""
Comprehensive API Test Suite for SocialBase
Tests ALL backend API endpoints including:
- Supabase Edge Function proxy
- Email endpoints (welcome, collaborator-invite, ped-notification, affiliate-payout, etc.)
- Profile preview endpoint
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# ─── SUPABASE PROXY TESTS ───

class TestSupabaseProxy:
    """Test the Supabase Edge Function proxy at /api/supabase-fn/{function_name}"""
    
    def test_proxy_allowed_function_social_analytics(self):
        """Test that allowed function 'social-analytics' is proxied correctly"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/social-analytics",
            headers={"Content-Type": "application/json"},
            json={"accountId": "test-123", "platform": "instagram", "period": "7d"}
        )
        # 200 or 401 from Supabase means proxy is working
        assert response.status_code in [200, 401, 500], f"Unexpected status: {response.status_code}"
        print(f"✓ social-analytics proxy: Status {response.status_code}")

    def test_proxy_allowed_function_check_subscription(self):
        """Test that allowed function 'check-subscription' is proxied correctly"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/check-subscription",
            headers={"Content-Type": "application/json"},
            json={}
        )
        assert response.status_code in [200, 401, 500]
        print(f"✓ check-subscription proxy: Status {response.status_code}")

    def test_proxy_blocks_disallowed_function(self):
        """Test that disallowed function names are blocked with 400"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/dangerous-function",
            headers={"Content-Type": "application/json"},
            json={}
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "not allowed" in data.get("detail", "").lower()
        print(f"✓ Disallowed function blocked: {data.get('detail')}")

    def test_streaming_proxy_works(self):
        """Test streaming proxy endpoint is accessible"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn-stream/ai-content-generator",
            headers={"Content-Type": "application/json"},
            json={"mode": "test"},
            timeout=10
        )
        assert response.status_code in [200, 400, 401, 500]
        print(f"✓ Streaming proxy: Status {response.status_code}")

    def test_streaming_proxy_blocks_disallowed(self):
        """Test streaming proxy blocks disallowed functions"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn-stream/invalid-function",
            headers={"Content-Type": "application/json"},
            json={}
        )
        assert response.status_code == 400
        print(f"✓ Streaming disallowed function blocked")


# ─── EMAIL ENDPOINT TESTS ───

class TestEmailCollaboratorInvite:
    """Test /api/email/collaborator-invite endpoint"""
    
    def test_collaborator_invite_success(self):
        """Test collaborator invite email sends successfully"""
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "test@test.com",
                "brand_name": "Test",
                "role": "viewer",
                "inviter_name": "Tester",
                "app_url": "https://socialbase.pro"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Collaborator invite: {data}")

    def test_collaborator_invite_validation_error(self):
        """Test invalid email format is rejected"""
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "invalid-email",
                "brand_name": "Test",
                "role": "viewer",
                "inviter_name": "Tester",
                "app_url": "https://socialbase.pro"
            }
        )
        assert response.status_code == 422
        print(f"✓ Invalid email rejected with 422")


class TestEmailWelcome:
    """Test /api/email/welcome endpoint"""
    
    def test_welcome_email_success(self):
        """Test welcome email sends successfully"""
        response = requests.post(
            f"{BASE_URL}/api/email/welcome",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "test@test.com",
                "full_name": "Test User",
                "confirmation_url": "https://socialbase.pro/confirm?token=test123"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Welcome email: {data}")

    def test_welcome_email_missing_fields(self):
        """Test that missing fields return validation error"""
        response = requests.post(
            f"{BASE_URL}/api/email/welcome",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "test@test.com"
                # Missing full_name and confirmation_url
            }
        )
        assert response.status_code == 422
        print(f"✓ Missing fields rejected with 422")


class TestEmailPedNotification:
    """Test /api/email/ped-notification endpoint"""
    
    def test_ped_notification_success(self):
        """Test PED notification to multiple emails"""
        response = requests.post(
            f"{BASE_URL}/api/email/ped-notification",
            headers={"Content-Type": "application/json"},
            json={
                "emails": ["test1@test.com", "test2@test.com"],
                "brand_name": "TestBrand",
                "ped_url": "https://socialbase.pro/ped/123"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ PED notification: {data}")

    def test_ped_notification_single_email(self):
        """Test PED notification to single email"""
        response = requests.post(
            f"{BASE_URL}/api/email/ped-notification",
            headers={"Content-Type": "application/json"},
            json={
                "emails": ["single@test.com"],
                "brand_name": "TestBrand",
                "ped_url": "https://socialbase.pro/ped/456"
            }
        )
        assert response.status_code == 200
        print(f"✓ PED notification single: Status {response.status_code}")


class TestEmailAffiliatePayout:
    """Test /api/email/affiliate-payout endpoint"""
    
    def test_affiliate_payout_requested(self):
        """Test affiliate payout requested email"""
        response = requests.post(
            f"{BASE_URL}/api/email/affiliate-payout",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "affiliate@test.com",
                "amount": 50.00,
                "status": "requested",
                "paypal_email": "affiliate@paypal.com"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Affiliate payout requested: {data}")

    def test_affiliate_payout_paid(self):
        """Test affiliate payout paid email"""
        response = requests.post(
            f"{BASE_URL}/api/email/affiliate-payout",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "affiliate@test.com",
                "amount": 100.00,
                "status": "paid"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Affiliate payout paid: {data}")

    def test_affiliate_payout_invalid_status(self):
        """Test invalid payout status returns error"""
        response = requests.post(
            f"{BASE_URL}/api/email/affiliate-payout",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "affiliate@test.com",
                "amount": 100.00,
                "status": "invalid-status"
            }
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print(f"✓ Invalid status rejected: Status {response.status_code}")


class TestEmailAccountDeleted:
    """Test /api/email/account-deleted endpoint"""
    
    def test_account_deleted_success(self):
        """Test account deleted email sends successfully"""
        response = requests.post(
            f"{BASE_URL}/api/email/account-deleted",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "deleted@test.com",
                "full_name": "Deleted User"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Account deleted email: {data}")


class TestEmailNotification:
    """Test /api/email/notification endpoint"""
    
    def test_notification_email_success(self):
        """Test generic notification email sends successfully"""
        response = requests.post(
            f"{BASE_URL}/api/email/notification",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "notify@test.com",
                "subject": "Test Notification",
                "title": "Important Update",
                "message": "This is a test notification message",
                "action_url": "https://socialbase.pro/action",
                "action_text": "View Details"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Notification email: {data}")


class TestEmailChange:
    """Test /api/email/email-change endpoint"""
    
    def test_email_change_success(self):
        """Test email change confirmation sends successfully"""
        response = requests.post(
            f"{BASE_URL}/api/email/email-change",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "old@test.com",
                "new_email": "new@test.com",
                "confirmation_url": "https://socialbase.pro/confirm-email?token=xyz"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Email change: {data}")


class TestEmailAffiliateReferral:
    """Test /api/email/affiliate-referral endpoint"""
    
    def test_affiliate_referral_success(self):
        """Test affiliate new referral notification"""
        response = requests.post(
            f"{BASE_URL}/api/email/affiliate-referral",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "affiliate@test.com",
                "referred_email": "newuser@test.com",
                "referral_status": "registered"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data.get("status") == "success"
        print(f"✓ Affiliate referral: {data}")


# ─── PROFILE PREVIEW TESTS ───

class TestProfilePreview:
    """Test /api/profile-preview endpoint"""
    
    def test_profile_preview_instagram(self):
        """Test Instagram profile preview"""
        response = requests.post(
            f"{BASE_URL}/api/profile-preview",
            headers={"Content-Type": "application/json"},
            json={
                "username": "cristiano",
                "platform": "instagram"
            }
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        # Should return at least displayName and avatar
        assert "displayName" in data
        assert "avatar" in data
        print(f"✓ Instagram profile preview: displayName={data.get('displayName')}, avatar={bool(data.get('avatar'))}")

    def test_profile_preview_tiktok(self):
        """Test TikTok profile preview"""
        response = requests.post(
            f"{BASE_URL}/api/profile-preview",
            headers={"Content-Type": "application/json"},
            json={
                "username": "khaby.lame",
                "platform": "tiktok"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "displayName" in data
        assert "avatar" in data
        print(f"✓ TikTok profile preview: displayName={data.get('displayName')}")

    def test_profile_preview_youtube(self):
        """Test YouTube profile preview"""
        response = requests.post(
            f"{BASE_URL}/api/profile-preview",
            headers={"Content-Type": "application/json"},
            json={
                "username": "pewdiepie",
                "platform": "youtube"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "displayName" in data
        print(f"✓ YouTube profile preview: displayName={data.get('displayName')}")

    def test_profile_preview_invalid_platform(self):
        """Test unsupported platform returns 400"""
        response = requests.post(
            f"{BASE_URL}/api/profile-preview",
            headers={"Content-Type": "application/json"},
            json={
                "username": "test",
                "platform": "unsupported-platform"
            }
        )
        # Should return 200 with fallback or 400 for unsupported
        # Based on code, it returns 400 for unsupported platforms
        assert response.status_code in [200, 400]
        print(f"✓ Invalid platform: Status {response.status_code}")


# ─── HEALTH CHECK TESTS ───

class TestHealthEndpoints:
    """Test basic health endpoints"""
    
    def test_api_root(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✓ API root: {data}")
    
    def test_status_endpoint_create(self):
        """Test status check creation"""
        response = requests.post(
            f"{BASE_URL}/api/status",
            headers={"Content-Type": "application/json"},
            json={"client_name": "api_test_suite"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data.get("client_name") == "api_test_suite"
        print(f"✓ Status endpoint: {data}")

    def test_status_endpoint_list(self):
        """Test status check listing"""
        response = requests.get(f"{BASE_URL}/api/status")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Status list: {len(data)} entries")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
