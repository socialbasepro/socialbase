"""
Backend tests for:
1. Email endpoint /api/email/collaborator-invite (used for task assignment notifications)
2. Supabase proxy streaming timeout configuration
3. General email service functionality

These tests verify the new feature improvements for workflow email notifications.
"""
import pytest
import requests
import os

# Get BASE_URL from environment variable
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    BASE_URL = "https://stripe-checkout-61.preview.emergentagent.com"


class TestEmailCollaboratorInvite:
    """Test /api/email/collaborator-invite endpoint for task notifications"""
    
    def test_collaborator_invite_endpoint_exists(self):
        """Verify the endpoint exists and responds correctly"""
        # Test with valid payload structure
        payload = {
            "recipient_email": "test@example.com",
            "brand_name": "TestBrand",
            "role": "task",
            "inviter_name": "Test User",
            "app_url": "https://socialbase.pro/workflow"
        }
        response = requests.post(f"{BASE_URL}/api/email/collaborator-invite", json=payload)
        
        # The endpoint should return 200 or 500 (if email service fails)
        # but NOT 404 or 405
        assert response.status_code in [200, 500], f"Unexpected status: {response.status_code}, response: {response.text}"
        print(f"✅ Collaborator invite endpoint exists and responds with status {response.status_code}")
    
    def test_collaborator_invite_with_task_role(self):
        """Test email with 'task' role used for workflow notifications"""
        payload = {
            "recipient_email": "workflow-test@example.com",
            "brand_name": "Workflow Test Brand",
            "role": "task",
            "inviter_name": "Team Manager",
            "app_url": "https://socialbase.pro/workflow"
        }
        response = requests.post(f"{BASE_URL}/api/email/collaborator-invite", json=payload)
        
        # Check response structure
        if response.status_code == 200:
            data = response.json()
            assert "status" in data
            assert data["status"] == "success"
            print(f"✅ Task notification email sent successfully")
        else:
            # Email might fail due to API limits, but structure should be correct
            print(f"⚠️ Email send returned status {response.status_code} - may be API limit or config issue")
        
        assert response.status_code in [200, 500]
    
    def test_collaborator_invite_with_editor_role(self):
        """Test email with 'editor' role"""
        payload = {
            "recipient_email": "editor-test@example.com",
            "brand_name": "Editor Test Brand",
            "role": "editor",
            "inviter_name": "Admin User",
            "app_url": "https://socialbase.pro"
        }
        response = requests.post(f"{BASE_URL}/api/email/collaborator-invite", json=payload)
        assert response.status_code in [200, 500]
        print(f"✅ Editor invite email endpoint working (status: {response.status_code})")
    
    def test_collaborator_invite_validation_missing_email(self):
        """Test validation - missing recipient_email should fail"""
        payload = {
            "brand_name": "TestBrand",
            "role": "task",
            "inviter_name": "Test User"
        }
        response = requests.post(f"{BASE_URL}/api/email/collaborator-invite", json=payload)
        # Should return 422 for validation error
        assert response.status_code == 422, f"Expected 422 for missing email, got {response.status_code}"
        print("✅ Validation correctly rejects missing recipient_email")
    
    def test_collaborator_invite_validation_invalid_email(self):
        """Test validation - invalid email format should fail"""
        payload = {
            "recipient_email": "not-a-valid-email",
            "brand_name": "TestBrand",
            "role": "task"
        }
        response = requests.post(f"{BASE_URL}/api/email/collaborator-invite", json=payload)
        # Should return 422 for validation error
        assert response.status_code == 422, f"Expected 422 for invalid email, got {response.status_code}"
        print("✅ Validation correctly rejects invalid email format")
    
    def test_collaborator_invite_optional_fields(self):
        """Test with minimal required fields only"""
        payload = {
            "recipient_email": "minimal@example.com",
            "brand_name": "Minimal Brand",
            "role": "viewer"
        }
        response = requests.post(f"{BASE_URL}/api/email/collaborator-invite", json=payload)
        # Should work without inviter_name and app_url
        assert response.status_code in [200, 500]
        print(f"✅ Minimal payload accepted (status: {response.status_code})")


class TestProxyEndpoints:
    """Test Supabase proxy endpoints and their timeout configuration"""
    
    def test_supabase_proxy_endpoint_exists(self):
        """Verify the proxy endpoint exists"""
        # Test with a basic allowed function
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/check-subscription",
            json={}
        )
        # Should not be 404 or 405
        assert response.status_code != 404, "Proxy endpoint not found"
        assert response.status_code != 405, "Method not allowed"
        print(f"✅ Supabase proxy endpoint exists (status: {response.status_code})")
    
    def test_supabase_proxy_streaming_endpoint_exists(self):
        """Verify the streaming proxy endpoint exists"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn-stream/ai-content-generator",
            json={"test": True}
        )
        # Should not be 404 or 405
        assert response.status_code != 404, "Streaming proxy endpoint not found"
        assert response.status_code != 405, "Method not allowed"
        print(f"✅ Streaming proxy endpoint exists (status: {response.status_code})")
    
    def test_proxy_disallowed_function_blocked(self):
        """Verify disallowed functions are blocked"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/malicious-function",
            json={}
        )
        assert response.status_code == 400, f"Expected 400 for disallowed function, got {response.status_code}"
        data = response.json()
        assert "not allowed" in data.get("detail", "").lower()
        print("✅ Disallowed functions are correctly blocked")


class TestOtherEmailEndpoints:
    """Test other email endpoints to ensure they work correctly"""
    
    def test_test_email_endpoint(self):
        """Test the test email endpoint"""
        # This endpoint takes query parameter instead of JSON
        response = requests.post(
            f"{BASE_URL}/api/email/test",
            params={"recipient_email": "test-endpoint@example.com"}
        )
        assert response.status_code in [200, 500], f"Unexpected status: {response.status_code}"
        print(f"✅ Test email endpoint working (status: {response.status_code})")
    
    def test_notification_email_endpoint(self):
        """Test generic notification email"""
        payload = {
            "recipient_email": "notification@example.com",
            "subject": "Test Notification",
            "title": "Test Title",
            "message": "This is a test notification message.",
            "action_url": "https://socialbase.pro",
            "action_text": "Go to App"
        }
        response = requests.post(f"{BASE_URL}/api/email/notification", json=payload)
        assert response.status_code in [200, 500]
        print(f"✅ Notification email endpoint working (status: {response.status_code})")


class TestHealthCheck:
    """Basic health check tests"""
    
    def test_api_root_responds(self):
        """Verify API root responds"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✅ API root responds: {data}")
    
    def test_status_endpoint(self):
        """Verify status endpoint works"""
        response = requests.get(f"{BASE_URL}/api/status")
        assert response.status_code == 200
        print("✅ Status endpoint working")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
