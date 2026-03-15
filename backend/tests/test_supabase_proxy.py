"""
Test Supabase Edge Function Proxy Endpoints
Tests the generic backend proxy for Supabase Edge Functions at /api/supabase-fn/{function_name}
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestSupabaseProxy:
    """Test the Supabase Edge Function proxy endpoints"""
    
    def test_proxy_social_analytics_unauthorized(self):
        """Test that social-analytics returns Unauthorized without valid token"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/social-analytics",
            headers={"Content-Type": "application/json"},
            json={"accountId": "test-123", "platform": "instagram", "period": "7d"}
        )
        # Proxy forwards Supabase's response including the 401 status code
        # This is expected behavior when no valid user token is provided
        assert response.status_code in [200, 401], f"Unexpected status: {response.status_code}"
        data = response.json()
        # Expected: {"error": "Unauthorized"} from Supabase
        assert "error" in data or "Unauthorized" in str(data)
        print(f"social-analytics response (no token): Status {response.status_code}, Data: {data}")

    def test_proxy_invalid_function_rejected(self):
        """Test that invalid function names are rejected with 400"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn/invalid-function-name",
            headers={"Content-Type": "application/json"},
            json={}
        )
        assert response.status_code == 400
        data = response.json()
        assert "not allowed" in data.get("detail", "").lower()
        print(f"Invalid function rejection: {data}")

    def test_proxy_allowed_functions_list(self):
        """Test multiple allowed functions are reachable (even if they fail auth or validation)"""
        allowed_functions = [
            "social-analytics",
            "ai-content-generator",
            "check-subscription",
            "create-checkout",
        ]
        
        for func_name in allowed_functions:
            response = requests.post(
                f"{BASE_URL}/api/supabase-fn/{func_name}",
                headers={"Content-Type": "application/json"},
                json={}
            )
            # The proxy should forward to Supabase - any response means proxy is working
            # Note: 400/401 can come from Supabase itself (validation/auth errors)
            # We verify proxy works by checking we don't get "Function not allowed" message
            if response.status_code == 400:
                data = response.json()
                # If it's "not allowed" error, the proxy rejected it - that's a failure
                # If it's a Supabase validation error, proxy worked correctly
                assert "not allowed" not in str(data).lower(), f"Function {func_name} was rejected by proxy"
            print(f"Function {func_name}: Status {response.status_code}")


class TestStreamingProxy:
    """Test the streaming Supabase Edge Function proxy"""
    
    def test_streaming_endpoint_exists(self):
        """Test that streaming endpoint is accessible"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn-stream/ai-content-generator",
            headers={"Content-Type": "application/json"},
            json={"mode": "test"},
            timeout=10
        )
        # Endpoint should not return 404 or 500
        assert response.status_code in [200, 401, 403], f"Unexpected status: {response.status_code}"
        print(f"Streaming endpoint response: Status {response.status_code}")
    
    def test_streaming_invalid_function_rejected(self):
        """Test that streaming proxy also rejects invalid function names"""
        response = requests.post(
            f"{BASE_URL}/api/supabase-fn-stream/invalid-stream-func",
            headers={"Content-Type": "application/json"},
            json={}
        )
        assert response.status_code == 400
        print(f"Streaming invalid function rejection: {response.json()}")


class TestEmailEndpoints:
    """Test email endpoints that should be working"""
    
    def test_collaborator_invite_email(self):
        """Test collaborator invite email sends successfully"""
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "test-collab@example.com",
                "brand_name": "TestBrandProxy",
                "role": "viewer",
                "inviter_name": "ProxyTester",
                "app_url": "https://socialbase.pro"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("status") == "success"
        print(f"Collaborator invite email: {data}")
    
    def test_collaborator_invite_invalid_email(self):
        """Test that invalid email is properly rejected"""
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            headers={"Content-Type": "application/json"},
            json={
                "recipient_email": "invalid-email-format",
                "brand_name": "TestBrand",
                "role": "viewer",
                "inviter_name": "Tester",
                "app_url": "https://socialbase.pro"
            }
        )
        # Should fail validation (422 for Pydantic validation error)
        assert response.status_code == 422
        print(f"Invalid email rejection: Status {response.status_code}")


class TestHealthEndpoints:
    """Test basic health endpoints"""
    
    def test_api_root(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"API root: {data}")
    
    def test_status_endpoint(self):
        """Test status endpoint"""
        response = requests.post(
            f"{BASE_URL}/api/status",
            headers={"Content-Type": "application/json"},
            json={"client_name": "test_client_proxy_check"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data.get("client_name") == "test_client_proxy_check"
        print(f"Status endpoint: {data}")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
