"""
Iteration 33 Tests: Session persistence, Assistenza page, Support ticket, Tawk.to removal, Brand logo removal
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestSupportTicketEndpoint:
    """Test the support ticket endpoint"""
    
    def test_support_ticket_success(self):
        """POST /api/support/ticket should return success"""
        response = requests.post(
            f"{BASE_URL}/api/support/ticket",
            json={
                "email": "test@example.com",
                "name": "Test User",
                "subject": "Test Subject",
                "category": "bug",
                "message": "This is a test message for the support ticket system."
            },
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("success") == True, f"Expected success=True, got {data}"
    
    def test_support_ticket_all_categories(self):
        """Test all support ticket categories"""
        categories = ["bug", "account", "billing", "feature", "other"]
        for cat in categories:
            response = requests.post(
                f"{BASE_URL}/api/support/ticket",
                json={
                    "email": f"test_{cat}@example.com",
                    "name": "Category Test",
                    "subject": f"Testing {cat} category",
                    "category": cat,
                    "message": f"Testing the {cat} category for support tickets."
                },
                headers={"Content-Type": "application/json"}
            )
            assert response.status_code == 200, f"Category {cat} failed: {response.status_code}"
            assert response.json().get("success") == True


class TestAuthEndpoints:
    """Test authentication endpoints for session persistence"""
    
    def test_login_returns_token(self):
        """Login should return a valid JWT token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={
                "email": "matteocelestebusiness@gmail.com",
                "password": "Socialbase2026!"
            },
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200, f"Login failed: {response.status_code} - {response.text}"
        data = response.json()
        assert "access_token" in data, "No access_token in response"
        assert "user" in data, "No user in response"
        assert data["user"]["email"] == "matteocelestebusiness@gmail.com"
        
        # Verify token structure (JWT has 3 parts)
        token = data["access_token"]
        parts = token.split(".")
        assert len(parts) == 3, "Token is not a valid JWT (should have 3 parts)"
    
    def test_auth_me_with_token(self):
        """GET /api/auth/me should return user info with valid token"""
        # First login to get token
        login_resp = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={
                "email": "matteocelestebusiness@gmail.com",
                "password": "Socialbase2026!"
            }
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        
        # Now test /auth/me
        me_resp = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert me_resp.status_code == 200, f"Auth/me failed: {me_resp.status_code}"
        data = me_resp.json()
        assert "user" in data
        assert data["user"]["email"] == "matteocelestebusiness@gmail.com"
    
    def test_auth_me_without_token_fails(self):
        """GET /api/auth/me without token should fail"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"


class TestAPIHealth:
    """Basic API health checks"""
    
    def test_api_root(self):
        """API root should be accessible"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        assert response.json().get("message") == "Hello World"
    
    def test_status_endpoint(self):
        """Status endpoint should work"""
        response = requests.get(f"{BASE_URL}/api/status")
        assert response.status_code == 200


class TestJWTSecretPersistence:
    """Test that JWT_SECRET is persistent (tokens work across requests)"""
    
    def test_token_works_multiple_times(self):
        """Same token should work for multiple requests (JWT_SECRET is persistent)"""
        # Login once
        login_resp = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={
                "email": "matteocelestebusiness@gmail.com",
                "password": "Socialbase2026!"
            }
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        
        # Use token multiple times
        for i in range(3):
            me_resp = requests.get(
                f"{BASE_URL}/api/auth/me",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert me_resp.status_code == 200, f"Request {i+1} failed with token"
            assert me_resp.json()["user"]["email"] == "matteocelestebusiness@gmail.com"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
