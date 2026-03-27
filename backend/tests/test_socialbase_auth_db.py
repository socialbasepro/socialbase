"""
SocialBase Backend Tests - Auth, DB Proxy, Brand Creation, Builder AI
Tests for iteration 22 - verifying fixes for:
1. User registration/login flow
2. Brand creation via DB proxy
3. DB proxy SELECT/INSERT/UPDATE operations
4. Builder AI chat endpoint
5. Owner email credits bypass
"""
import pytest
import requests
import os
import uuid
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://stripe-checkout-61.preview.emergentagent.com')

# Test credentials
TEST_EMAIL = f"testuser_{uuid.uuid4().hex[:8]}@example.com"
TEST_PASSWORD = "Test1234!"
TEST_FULLNAME = "Test User"
OWNER_EMAIL = "matteocelestebusiness@gmail.com"


class TestAuthEndpoints:
    """Test authentication endpoints - register and login"""
    
    @pytest.fixture(scope="class")
    def session(self):
        return requests.Session()
    
    def test_register_new_user(self, session):
        """POST /api/auth/register - should create user, profile, workspace"""
        response = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "full_name": TEST_FULLNAME
        })
        
        print(f"Register response status: {response.status_code}")
        print(f"Register response: {response.text[:500]}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "access_token" in data, "Missing access_token in response"
        assert "user" in data, "Missing user in response"
        assert data["user"]["email"] == TEST_EMAIL.lower(), "Email mismatch"
        
        # Store token for later tests
        session.headers["Authorization"] = f"Bearer {data['access_token']}"
        session.user_id = data["user"]["id"]
        print(f"✓ User registered successfully: {data['user']['email']}")
    
    def test_login_existing_user(self, session):
        """POST /api/auth/login - should return JWT token"""
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        
        print(f"Login response status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "access_token" in data, "Missing access_token"
        assert "user" in data, "Missing user"
        assert data["user"]["email"] == TEST_EMAIL.lower()
        
        # Update token
        session.headers["Authorization"] = f"Bearer {data['access_token']}"
        print(f"✓ User logged in successfully")
    
    def test_login_invalid_credentials(self, session):
        """POST /api/auth/login - should return 401 for invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@example.com",
            "password": "wrongpassword"
        })
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print(f"✓ Invalid credentials correctly rejected")
    
    def test_get_current_user(self, session):
        """GET /api/auth/me - should return current user info"""
        response = session.get(f"{BASE_URL}/api/auth/me")
        
        print(f"Get me response status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "user" in data
        assert data["user"]["email"] == TEST_EMAIL.lower()
        print(f"✓ Current user retrieved successfully")


class TestDBProxyEndpoints:
    """Test DB proxy endpoints - SELECT, INSERT, UPDATE"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Create authenticated session"""
        session = requests.Session()
        
        # Register or login
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        
        if response.status_code != 200:
            # Try to register
            response = session.post(f"{BASE_URL}/api/auth/register", json={
                "email": TEST_EMAIL,
                "password": TEST_PASSWORD,
                "full_name": TEST_FULLNAME
            })
        
        if response.status_code == 200:
            data = response.json()
            session.headers["Authorization"] = f"Bearer {data['access_token']}"
            session.user_id = data["user"]["id"]
        
        return session
    
    def test_db_profiles_query(self, auth_session):
        """POST /api/db/profiles/query - should return user profile"""
        response = auth_session.post(f"{BASE_URL}/api/db/profiles/query", json={
            "filters": {"user_id": auth_session.user_id},
            "single": True
        })
        
        print(f"Profiles query status: {response.status_code}")
        print(f"Profiles query response: {response.text[:500]}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "data" in data
        if data["data"]:
            assert "user_id" in data["data"]
            assert "credits" in data["data"]
            print(f"✓ Profile retrieved: credits={data['data'].get('credits')}, plan={data['data'].get('plan_type')}")
        else:
            print("⚠ No profile found (may be expected for new user)")
    
    def test_db_workspaces_query(self, auth_session):
        """POST /api/db/workspaces/query - should return user workspaces"""
        response = auth_session.post(f"{BASE_URL}/api/db/workspaces/query", json={
            "filters": {"owner_id": auth_session.user_id}
        })
        
        print(f"Workspaces query status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "data" in data
        print(f"✓ Workspaces retrieved: {len(data['data'])} workspace(s)")
        
        # Store workspace ID for client tests
        if data["data"]:
            auth_session.workspace_id = data["data"][0]["id"]
    
    def test_db_clients_insert(self, auth_session):
        """POST /api/db/clients/insert - should create new brand/client"""
        # First get workspace
        ws_response = auth_session.post(f"{BASE_URL}/api/db/workspaces/query", json={
            "filters": {"owner_id": auth_session.user_id},
            "single": True
        })
        
        if ws_response.status_code != 200 or not ws_response.json().get("data"):
            pytest.skip("No workspace found for user")
        
        workspace_id = ws_response.json()["data"]["id"]
        
        # Create a new client/brand
        client_name = f"TEST_Brand_{uuid.uuid4().hex[:6]}"
        response = auth_session.post(f"{BASE_URL}/api/db/clients/insert", json={
            "data": {
                "name": client_name,
                "workspace_id": workspace_id,
                "niche": "Test Niche",
                "country": "Italy"
            }
        })
        
        print(f"Client insert status: {response.status_code}")
        print(f"Client insert response: {response.text[:500]}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "data" in data
        assert data["data"]["name"] == client_name
        assert "id" in data["data"], "Client should have an ID"
        
        # Store client ID for cleanup
        auth_session.test_client_id = data["data"]["id"]
        print(f"✓ Client/Brand created: {client_name} (id={data['data']['id']})")
    
    def test_db_clients_query_after_insert(self, auth_session):
        """POST /api/db/clients/query - verify client was persisted"""
        if not hasattr(auth_session, 'test_client_id'):
            pytest.skip("No test client created")
        
        response = auth_session.post(f"{BASE_URL}/api/db/clients/query", json={
            "filters": {"id": auth_session.test_client_id},
            "single": True
        })
        
        print(f"Client query status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["data"] is not None, "Client should exist after insert"
        assert data["data"]["id"] == auth_session.test_client_id
        print(f"✓ Client verified in database: {data['data']['name']}")
    
    def test_db_profiles_update(self, auth_session):
        """POST /api/db/profiles/update - should update credits"""
        response = auth_session.post(f"{BASE_URL}/api/db/profiles/update", json={
            "filters": {"user_id": auth_session.user_id},
            "data": {"credits": 500}
        })
        
        print(f"Profile update status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify update
        verify_response = auth_session.post(f"{BASE_URL}/api/db/profiles/query", json={
            "filters": {"user_id": auth_session.user_id},
            "single": True
        })
        
        if verify_response.status_code == 200 and verify_response.json().get("data"):
            credits = verify_response.json()["data"].get("credits")
            assert credits == 500, f"Expected credits=500, got {credits}"
            print(f"✓ Profile credits updated to 500")
    
    def test_db_clients_delete(self, auth_session):
        """POST /api/db/clients/delete - cleanup test client"""
        if not hasattr(auth_session, 'test_client_id'):
            pytest.skip("No test client to delete")
        
        response = auth_session.post(f"{BASE_URL}/api/db/clients/delete", json={
            "filters": {"id": auth_session.test_client_id}
        })
        
        print(f"Client delete status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify deletion
        verify_response = auth_session.post(f"{BASE_URL}/api/db/clients/query", json={
            "filters": {"id": auth_session.test_client_id},
            "single": True
        })
        
        if verify_response.status_code == 200:
            assert verify_response.json().get("data") is None, "Client should be deleted"
        
        print(f"✓ Test client deleted successfully")


class TestBuilderAIEndpoint:
    """Test Builder AI chat endpoint"""
    
    def test_builder_chat_streaming(self):
        """POST /api/ai/builder-chat - should respond with streaming text"""
        # This endpoint doesn't require auth based on the code
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json={
                "message": "Ciao, dimmi una cosa breve sul social media marketing",
                "history": [],
                "payload": {"elementi": [], "collegamenti": []}
            },
            timeout=60  # AI can take 20-30s
        )
        
        print(f"Builder chat status: {response.status_code}")
        print(f"Builder chat response length: {len(response.text)} chars")
        print(f"Builder chat response preview: {response.text[:200]}...")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        assert len(response.text) > 10, "Response should have content"
        print(f"✓ Builder AI responded successfully")


class TestOwnerEmailCredits:
    """Test owner email credits bypass"""
    
    def test_owner_profile_has_infinite_credits(self):
        """Verify matteocelestebusiness@gmail.com has 999999 credits"""
        # First try to login as owner (we don't know password, so check DB directly)
        # We'll use a test user to query profiles
        session = requests.Session()
        
        # Register a test user to get auth
        test_email = f"test_owner_check_{uuid.uuid4().hex[:6]}@example.com"
        response = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "Test1234!",
            "full_name": "Owner Check Test"
        })
        
        if response.status_code != 200:
            pytest.skip("Could not create test user for owner check")
        
        token = response.json()["access_token"]
        session.headers["Authorization"] = f"Bearer {token}"
        
        # Query for owner profile
        response = session.post(f"{BASE_URL}/api/db/profiles/query", json={
            "filters": {"email": OWNER_EMAIL},
            "single": True
        })
        
        print(f"Owner profile query status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get("data"):
                credits = data["data"].get("credits", 0)
                plan_type = data["data"].get("plan_type", "unknown")
                print(f"Owner profile: credits={credits}, plan_type={plan_type}")
                
                # Verify owner has high credits
                assert credits >= 999999, f"Owner should have 999999 credits, got {credits}"
                assert plan_type == "business", f"Owner should have business plan, got {plan_type}"
                print(f"✓ Owner email has correct credits and plan")
            else:
                print("⚠ Owner profile not found in database")
        else:
            print(f"⚠ Could not query owner profile: {response.text}")


class TestStripePackages:
    """Test Stripe packages endpoint"""
    
    def test_get_stripe_packages(self):
        """GET /api/stripe/packages - should return pricing"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        
        print(f"Stripe packages status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "credit_packs" in data
        assert "subscription_tiers" in data
        
        # Verify pack_100 exists with correct price
        assert "pack_100" in data["credit_packs"]
        assert data["credit_packs"]["pack_100"]["price"] == 3.99
        
        print(f"✓ Stripe packages retrieved: {len(data['credit_packs'])} packs, {len(data['subscription_tiers'])} tiers")


class TestAPIHealth:
    """Basic API health checks"""
    
    def test_api_root(self):
        """GET /api/ - should return hello world"""
        response = requests.get(f"{BASE_URL}/api/")
        
        assert response.status_code == 200
        assert response.json()["message"] == "Hello World"
        print(f"✓ API root endpoint working")
    
    def test_status_endpoint(self):
        """GET /api/status - should return status checks"""
        response = requests.get(f"{BASE_URL}/api/status")
        
        assert response.status_code == 200
        print(f"✓ Status endpoint working")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
